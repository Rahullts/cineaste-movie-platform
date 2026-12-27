import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";
import type { MediaType } from "@/types";
import type {
  IncomingSharePayload,
  RecognizedCandidate,
  SharePipelineStep,
  ShareRecognitionResponse,
} from "./types";
import { runPlatformHandler } from "./platform-handlers";
import { analyzeSharedText } from "./text-analyzer";
import {
  lookupByImdbId,
  lookupDirectTmdb,
  matchMultipleTitleQueries,
  searchCandidatesForQuery,
  searchCimaCatalogue,
} from "./matcher";
import { sanitizeControlChars } from "./url-utils";

export interface RecognizeOptions {
  overrideQuery?: string;
  preferredType?: MediaType;
  supabase?: SupabaseClient<Database> | null;
}

/**
 * Reusable 9-step Content Recognition Pipeline.
 * Designed to stay completely independent of Next.js / browser UI so the same core
 * can power Web Share Target (Android PWA), native Android share intents, and
 * future iOS Share Extensions.
 *
 * Processing order:
 * 1. Identify source platform from shared URL
 * 2. Extract and normalize original URL
 * 3. Extract shared title and text (and legitimate public metadata)
 * 4. Look for movie/series titles in available text
 * 5. Identify possible actors, directors, release years, language & TV references
 * 6. Check existing CIMA catalogue
 * 7. Compare candidates with available movie & TV metadata
 * 8. Determine most likely match(es)
 * 9. Return structured catalogue response
 */
export async function recognizeSharedContent(
  payload: IncomingSharePayload,
  options: RecognizeOptions = {}
): Promise<ShareRecognitionResponse> {
  const steps: SharePipelineStep[] = [];
  const rawTitle = sanitizeControlChars(payload.title || "", 500);
  const rawText = sanitizeControlChars(payload.text || "", 4000);
  const rawUrl = sanitizeControlChars(payload.url || "", 2048);
  const overrideQuery = sanitizeControlChars(options.overrideQuery || "", 160);

  // Step 1–3: Platform handler (URL validation, normalization, safe public oEmbed)
  const platformRes = await runPlatformHandler({
    title: rawTitle,
    text: rawText,
    url: rawUrl,
  });

  steps.push({
    id: "platform",
    label: "Identify source platform",
    status: platformRes.platform === "unsupported" ? "warning" : "done",
    detail: platformRes.platformLabel,
  });

  steps.push({
    id: "url",
    label: "Validate and normalize URL",
    status:
      platformRes.accessibility === "blocked"
        ? "warning"
        : platformRes.normalizedUrl
          ? "done"
          : "skipped",
    detail: platformRes.normalizedUrl
      ? "Public link validated"
      : platformRes.accessibility === "blocked"
        ? platformRes.error || "Blocked unsafe URL"
        : "No link included",
  });

  const creatorNames = platformRes.creatorName ? [platformRes.creatorName] : [];
  steps.push({
    id: "text",
    label: "Extract shared title & text",
    status:
      rawTitle || rawText || platformRes.metadataTitle || platformRes.metadataText
        ? "done"
        : "warning",
    detail: platformRes.metadataTitle
      ? "Read public metadata title"
      : rawTitle || rawText
        ? "Using shared message text"
        : "No readable text available",
  });

  // Short-circuit if the URL was blocked (e.g. javascript:, private IP) AND user didn't provide an override query
  if (platformRes.accessibility === "blocked" && !overrideQuery) {
    steps.push(
      { id: "titles", label: "Detect movie & series titles", status: "skipped" },
      { id: "signals", label: "Extract year, language & people", status: "skipped" },
      { id: "catalogue", label: "Check CIMA catalogue", status: "skipped" },
      { id: "metadata", label: "Compare movie & TV metadata", status: "skipped" },
      { id: "ranking", label: "Score & rank matches", status: "skipped" },
      { id: "complete", label: "Complete", status: "warning", detail: "Unsupported or unsafe link" }
    );
    return {
      status: "unsupported",
      platform: platformRes.platform,
      platformLabel: platformRes.platformLabel,
      contentKind: platformRes.contentKind,
      sourceUrl: null,
      accessibility: "blocked",
      platformNote: platformRes.note,
      creatorIgnored: creatorNames,
      preview: {
        title: rawTitle,
        text: rawText,
        url: null,
        metadataTitle: null,
        episodeHint: null,
      },
      extractedQueries: [],
      signals: { peopleHints: [], descriptorKeywords: [] },
      isMultiTitle: false,
      confidence: "none",
      topMatch: null,
      candidates: [],
      multiItems: [],
      tvSearchLimited: false,
      catalogueMatchesCount: 0,
      steps,
      processedAt: new Date().toISOString(),
    };
  }

  // Step 4–5: Text analysis & signal extraction
  const analysis = overrideQuery
    ? analyzeSharedText({
        title: overrideQuery,
        creatorNames,
      })
    : analyzeSharedText({
        title: rawTitle,
        text: rawText,
        metadataTitle: platformRes.metadataTitle,
        metadataText: platformRes.metadataText,
        slugTitle: platformRes.slugTitle,
        slugYear: platformRes.slugYear,
        creatorNames,
      });

  if (options.preferredType && analysis.queries.length > 0) {
    analysis.queries = analysis.queries.map((q) => ({
      ...q,
      mediaTypeHint: options.preferredType,
    }));
  }

  const allIgnoredCreators = Array.from(
    new Set([...creatorNames, ...analysis.ignoredHandles])
  ).slice(0, 6);

  // If user directly pasted a TMDB or IMDb ID URL (and didn't override), do exact direct lookup!
  if (!overrideQuery && (platformRes.directTmdbId || platformRes.directImdbId)) {
    steps.push({
      id: "titles",
      label: "Detect movie & series titles",
      status: "done",
      detail: platformRes.directTmdbId
        ? `Direct TMDB #${platformRes.directTmdbId}`
        : `Direct IMDb ${platformRes.directImdbId}`,
    });
    steps.push({
      id: "signals",
      label: "Extract year, language & people",
      status: "done",
      detail: "Direct catalogue identifier",
    });
    steps.push({
      id: "catalogue",
      label: "Check CIMA catalogue",
      status: "done",
      detail: "Checking direct record",
    });

    const directRes = platformRes.directTmdbId
      ? await lookupDirectTmdb(
          platformRes.directTmdbId,
          platformRes.directMediaType || "movie"
        )
      : await lookupByImdbId(platformRes.directImdbId!);

    steps.push({
      id: "metadata",
      label: "Compare movie & TV metadata",
      status: directRes.candidate ? "done" : "warning",
      detail: directRes.candidate ? "Exact record verified" : "Identifier lookup returned no result",
    });
    steps.push({
      id: "ranking",
      label: "Score & rank matches",
      status: directRes.candidate ? "done" : "skipped",
      detail: directRes.candidate ? "99% confidence" : undefined,
    });
    steps.push({
      id: "complete",
      label: "Complete",
      status: directRes.candidate ? "done" : "warning",
    });

    return {
      status: directRes.candidate ? "matched" : "no_match",
      platform: platformRes.platform,
      platformLabel: platformRes.platformLabel,
      contentKind: platformRes.contentKind,
      sourceUrl: platformRes.normalizedUrl,
      accessibility: platformRes.accessibility,
      platformNote: platformRes.note,
      creatorIgnored: allIgnoredCreators,
      preview: {
        title: rawTitle,
        text: rawText,
        url: platformRes.normalizedUrl,
        metadataTitle: platformRes.metadataTitle || null,
        episodeHint: analysis.episodeHint || null,
      },
      extractedQueries: directRes.candidate ? [directRes.candidate.movie.title] : [],
      signals: {
        year: analysis.year,
        language: analysis.language,
        mediaTypeHint: platformRes.directMediaType || analysis.mediaTypeHint,
        peopleHints: analysis.peopleHints,
        descriptorKeywords: analysis.descriptorKeywords,
      },
      isMultiTitle: false,
      confidence: directRes.candidate ? "exact" : "none",
      topMatch: directRes.candidate,
      candidates: directRes.candidate ? [directRes.candidate] : [],
      multiItems: [],
      tvSearchLimited: directRes.tvLimited,
      catalogueMatchesCount: 0,
      steps,
      processedAt: new Date().toISOString(),
    };
  }

  steps.push({
    id: "titles",
    label: "Detect movie & series titles",
    status: analysis.queries.length > 0 ? "done" : "warning",
    detail:
      analysis.queries.length === 0
        ? "No explicit title detected"
        : analysis.isMultiTitle
          ? `Detected ${analysis.queries.length} titles`
          : analysis.queries[0].fromDescriptor
            ? "Using descriptive clues"
            : `Found "${analysis.queries[0].query}"`,
  });

  const signalSummaryParts: string[] = [];
  if (analysis.year) signalSummaryParts.push(`Year ${analysis.year}`);
  if (analysis.language) signalSummaryParts.push(`Lang ${analysis.language.toUpperCase()}`);
  if (analysis.mediaTypeHint === "tv") signalSummaryParts.push("TV Series");
  if (analysis.peopleHints.length > 0) signalSummaryParts.push(`${analysis.peopleHints.length} person clue(s)`);
  steps.push({
    id: "signals",
    label: "Extract year, language & people",
    status: signalSummaryParts.length > 0 || analysis.descriptorKeywords.length > 0 ? "done" : "skipped",
    detail: signalSummaryParts.join(" · ") || (analysis.descriptorKeywords.length > 0 ? `${analysis.descriptorKeywords.length} context clue(s)` : "None detected"),
  });

  if (analysis.queries.length === 0) {
    const isInaccessible =
      platformRes.accessibility === "private_or_deleted" ||
      platformRes.accessibility === "blocked";
    steps.push(
      { id: "catalogue", label: "Check CIMA catalogue", status: "skipped" },
      { id: "metadata", label: "Compare movie & TV metadata", status: "skipped" },
      { id: "ranking", label: "Score & rank matches", status: "skipped" },
      {
        id: "complete",
        label: "Complete",
        status: "warning",
        detail: isInaccessible ? "Source unavailable" : "Needs manual title",
      }
    );
    return {
      status: isInaccessible ? "inaccessible" : "no_match",
      platform: platformRes.platform,
      platformLabel: platformRes.platformLabel,
      contentKind: platformRes.contentKind,
      sourceUrl: platformRes.normalizedUrl,
      accessibility: platformRes.accessibility,
      platformNote: platformRes.note,
      creatorIgnored: allIgnoredCreators,
      preview: {
        title: rawTitle,
        text: rawText,
        url: platformRes.normalizedUrl,
        metadataTitle: platformRes.metadataTitle || null,
        episodeHint: analysis.episodeHint || null,
      },
      extractedQueries: [],
      signals: {
        year: analysis.year,
        language: analysis.language,
        mediaTypeHint: analysis.mediaTypeHint,
        peopleHints: analysis.peopleHints,
        descriptorKeywords: analysis.descriptorKeywords,
      },
      isMultiTitle: false,
      confidence: "none",
      topMatch: null,
      candidates: [],
      multiItems: [],
      tvSearchLimited: false,
      catalogueMatchesCount: 0,
      steps,
      processedAt: new Date().toISOString(),
    };
  }

  // Step 6: Check existing CIMA catalogue first
  const catalogueSeed = await searchCimaCatalogue(
    options.supabase || null,
    analysis.queries
  );
  steps.push({
    id: "catalogue",
    label: "Check CIMA catalogue",
    status: options.supabase ? "done" : "skipped",
    detail: options.supabase
      ? `${catalogueSeed.length} catalogue match(es)`
      : "Live catalogue lookup",
  });

  // Step 7–8: Multi-title list OR single/ambiguous recommendation matching
  if (analysis.isMultiTitle && !overrideQuery) {
    const multi = await matchMultipleTitleQueries(analysis.queries, catalogueSeed);
    const matchedGroups = multi.groups.filter((g) => g.bestMatch !== null);
    steps.push({
      id: "metadata",
      label: "Compare movie & TV metadata",
      status: "done",
      detail: `Checked ${analysis.queries.length} titles`,
    });
    steps.push({
      id: "ranking",
      label: "Score & rank matches",
      status: matchedGroups.length > 0 ? "done" : "warning",
      detail: `Matched ${matchedGroups.length} of ${analysis.queries.length}`,
    });
    steps.push({
      id: "complete",
      label: "Complete",
      status: matchedGroups.length > 0 ? "done" : "warning",
    });

    const allBest: RecognizedCandidate[] = matchedGroups
      .map((g) => g.bestMatch)
      .filter((x): x is RecognizedCandidate => Boolean(x));

    return {
      status: matchedGroups.length >= 2 ? "multiple_matches" : matchedGroups.length === 1 ? "matched" : "no_match",
      platform: platformRes.platform,
      platformLabel: platformRes.platformLabel,
      contentKind: platformRes.contentKind,
      sourceUrl: platformRes.normalizedUrl,
      accessibility: platformRes.accessibility,
      platformNote: platformRes.note,
      creatorIgnored: allIgnoredCreators,
      preview: {
        title: rawTitle,
        text: rawText,
        url: platformRes.normalizedUrl,
        metadataTitle: platformRes.metadataTitle || null,
        episodeHint: analysis.episodeHint || null,
      },
      extractedQueries: analysis.queries.map((q) => q.query),
      signals: {
        year: analysis.year,
        language: analysis.language,
        mediaTypeHint: analysis.mediaTypeHint,
        peopleHints: analysis.peopleHints,
        descriptorKeywords: analysis.descriptorKeywords,
      },
      isMultiTitle: matchedGroups.length >= 2,
      confidence:
        matchedGroups.length === 1 && allBest[0]
          ? allBest[0].confidence
          : matchedGroups.length > 1
            ? "high"
            : "none",
      topMatch: allBest[0] || null,
      candidates: allBest,
      multiItems: multi.groups,
      tvSearchLimited: multi.tvLimited,
      catalogueMatchesCount: catalogueSeed.length,
      steps,
      processedAt: new Date().toISOString(),
    };
  }

  // Single recommendation: try primary query first, fall back to second segmented query if weak
  const primaryQuery = analysis.queries[0];
  let bestResult = await searchCandidatesForQuery(primaryQuery, catalogueSeed);

  if (
    (bestResult.candidates.length === 0 || bestResult.confidence === "none") &&
    analysis.queries.length > 1
  ) {
    for (const altQ of analysis.queries.slice(1, 3)) {
      const altRes = await searchCandidatesForQuery(altQ, catalogueSeed);
      if ((altRes.candidates[0]?.score || 0) > (bestResult.candidates[0]?.score || 0)) {
        bestResult = altRes;
      }
      if (bestResult.confidence === "exact" || bestResult.confidence === "high") break;
    }
  }

  const topMatch = bestResult.candidates[0] || null;
  steps.push({
    id: "metadata",
    label: "Compare movie & TV metadata",
    status: bestResult.candidates.length > 0 ? "done" : "warning",
    detail: bestResult.candidates.length > 0 ? `Evaluated ${bestResult.candidates.length} candidate(s)` : "No matches returned",
  });
  steps.push({
    id: "ranking",
    label: "Score & rank matches",
    status: topMatch ? "done" : "skipped",
    detail: topMatch ? `${topMatch.score}% (${bestResult.confidence})` : undefined,
  });
  steps.push({
    id: "complete",
    label: "Complete",
    status: bestResult.confidence !== "none" ? "done" : "warning",
  });

  const status =
    bestResult.confidence === "none" || !topMatch
      ? platformRes.accessibility === "private_or_deleted"
        ? "inaccessible"
        : "no_match"
      : bestResult.confidence === "exact" || bestResult.confidence === "high"
        ? "matched"
        : "ambiguous";

  return {
    status,
    platform: platformRes.platform,
    platformLabel: platformRes.platformLabel,
    contentKind: platformRes.contentKind,
    sourceUrl: platformRes.normalizedUrl,
    accessibility: platformRes.accessibility,
    platformNote: platformRes.note,
    creatorIgnored: allIgnoredCreators,
    preview: {
      title: rawTitle,
      text: rawText,
      url: platformRes.normalizedUrl,
      metadataTitle: platformRes.metadataTitle || null,
      episodeHint: analysis.episodeHint || null,
    },
    extractedQueries: analysis.queries.map((q) => q.query),
    signals: {
      year: analysis.year,
      language: analysis.language,
      mediaTypeHint: analysis.mediaTypeHint,
      peopleHints: analysis.peopleHints,
      descriptorKeywords: analysis.descriptorKeywords,
    },
    isMultiTitle: false,
    confidence: bestResult.confidence,
    topMatch: bestResult.confidence === "none" ? null : topMatch,
    candidates: bestResult.candidates,
    multiItems: [],
    tvSearchLimited: bestResult.tvLimited,
    catalogueMatchesCount: catalogueSeed.length,
    steps,
    processedAt: new Date().toISOString(),
  };
}
