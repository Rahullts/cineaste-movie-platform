import { NextResponse } from "next/server";

const BASE44_APP_ID = "6a60f806337b57053bc5bc05";
const BASE44_PROXY_URL = `https://eminent-cine-vault-flow.base44.app/api/apps/${BASE44_APP_ID}/functions/tmdbProxy`;

function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (
    h === "localhost" ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h === "0.0.0.0" ||
    h === "::1" ||
    h.startsWith("127.") ||
    h.startsWith("10.") ||
    h.startsWith("192.168.") ||
    h.startsWith("169.254.")
  ) {
    return true;
  }
  const m172 = h.match(/^172\.(\d+)\./);
  if (m172) {
    const second = Number(m172[1]);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function cleanSlugWords(rawSlug: string): string {
  return decodeURIComponent(rawSlug)
    .replace(/[-_+]+/g, " ")
    .replace(/\b(official|trailer|teaser|review|explained|ending|clip|reel|shorts?|movie|film|full|hd|4k)\b/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const CAPTURE_LANGUAGE_HINTS: { regex: RegExp; code: string }[] = [
  { regex: /\btamil\b/gi, code: "ta" },
  { regex: /\btelugu\b/gi, code: "te" },
  { regex: /\bmalayalam\b/gi, code: "ml" },
  { regex: /\bkannada\b/gi, code: "kn" },
  { regex: /\bhindi|bollywood\b/gi, code: "hi" },
  { regex: /\bbengali\b/gi, code: "bn" },
  { regex: /\bmarathi\b/gi, code: "mr" },
  { regex: /\bkorean\b/gi, code: "ko" },
  { regex: /\bjapanese\b/gi, code: "ja" },
  { regex: /\bfrench\b/gi, code: "fr" },
  { regex: /\bspanish\b/gi, code: "es" },
];

function extractTitleAndYearFromText(rawText: string): {
  query: string;
  year?: number;
  language?: string;
} {
  let working = rawText
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[#@]\w+/g, " ")
    .replace(
      /\b(just|saw|watched|this|reel|video|youtube|instagram|short|shorts|from|about|recommendation|recommend|must watch|check out|movie|film|review|trailer|explained)\b/gi,
      " "
    );

  let language: string | undefined;
  for (const lang of CAPTURE_LANGUAGE_HINTS) {
    if (lang.regex.test(working)) {
      language = lang.code;
      working = working.replace(lang.regex, " ");
    }
  }

  const cleaned = working
    .replace(/[|•—–:()[\]"]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const yearMatch = cleaned.match(/\b(19[4-9]\d|20[0-2]\d)\b/);
  const year = yearMatch ? Number(yearMatch[1]) : undefined;
  const query = cleaned
    .replace(/\b(19[4-9]\d|20[0-2]\d)\b/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);

  return { query: query || rawText.trim().slice(0, 80), year, language };
}

function scoreCandidateMatch(
  movie: any,
  query: string,
  targetYear?: number,
  targetLanguage?: string
): number {
  const qLower = query.toLowerCase().trim();
  const titleLower = String(movie.title || "").toLowerCase().trim();
  let score = 0;

  if (titleLower === qLower) score += 100;
  else if (titleLower.startsWith(qLower)) score += 60;
  else if (titleLower.includes(qLower)) score += 40;
  else {
    const tokens = qLower.split(/\s+/).filter((t) => t.length >= 2);
    for (const t of tokens) {
      if (titleLower.includes(t)) score += 15;
    }
  }

  if (targetYear && movie.release_date) {
    const releaseYear = Number(String(movie.release_date).slice(0, 4));
    if (releaseYear === targetYear) score += 35;
    else if (Math.abs(releaseYear - targetYear) === 1) score += 12;
  }

  if (targetLanguage && movie.original_language === targetLanguage) {
    score += 30;
  }

  const votes = Number(movie.vote_count || 0);
  if (votes >= 50) score += Math.min(18, Math.log10(votes) * 4);
  if (movie.poster_path) score += 8;

  return score;
}

export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const rawInput = typeof body?.input === "string" ? body.input.trim() : "";
  const overrideQuery =
    typeof body?.overrideQuery === "string" ? body.overrideQuery.trim() : "";

  if (!rawInput && !overrideQuery) {
    return NextResponse.json(
      { error: "Paste a film link, post caption, or movie title." },
      { status: 400 }
    );
  }
  if (rawInput.length > 1000) {
    return NextResponse.json({ error: "Input text exceeds 1000 characters." }, { status: 400 });
  }

  let platform = "text";
  let sourceUrl: string | null = null;
  let extractedTitle = overrideQuery;
  let targetYear: number | undefined;
  let targetLanguage: string | undefined;
  let platformNote: string | null = null;
  let directTmdbId: number | null = null;

  if (!overrideQuery) {
    const urlMatch = rawInput.match(/https?:\/\/[^\s]+/i);
    if (urlMatch) {
      try {
        const parsed = new URL(urlMatch[0]);
        if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
          return NextResponse.json({ error: "Only HTTP/HTTPS URLs are supported." }, { status: 400 });
        }
        if (isPrivateOrBlockedHost(parsed.hostname)) {
          return NextResponse.json({ error: "Unsupported local or private URL." }, { status: 400 });
        }

        sourceUrl = parsed.toString();
        const host = parsed.hostname.toLowerCase().replace(/^www\./, "");

        // 1. TMDB URL -> direct movie ID lookup
        if (host.includes("themoviedb.org")) {
          platform = "tmdb";
          const idMatch = parsed.pathname.match(/\/movie\/(\d+)/);
          if (idMatch) {
            directTmdbId = Number(idMatch[1]);
          } else {
            const slugMatch = parsed.pathname.match(/\/movie\/\d+-([^/?]+)/);
            if (slugMatch) extractedTitle = cleanSlugWords(slugMatch[1]);
          }
        }
        // 2. Letterboxd URL -> clean slug + optional year
        else if (host.includes("letterboxd.com") || host === "boxd.it") {
          platform = "letterboxd";
          const slugMatch = parsed.pathname.match(/\/film\/([^/?#]+)/);
          if (slugMatch) {
            const parsedSlug = extractTitleAndYearFromText(cleanSlugWords(slugMatch[1]));
            extractedTitle = parsedSlug.query;
            targetYear = parsedSlug.year;
          } else {
            platformNote = "Shortened boxd.it links hide film slugs—confirm or type the movie title below.";
          }
        }
        // 3. YouTube -> official oEmbed API (safe, public metadata)
        else if (host.includes("youtube.com") || host === "youtu.be") {
          platform = "youtube";
          try {
            const oembedUrl = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(
              sourceUrl
            )}`;
            const oeRes = await fetch(oembedUrl, { signal: AbortSignal.timeout(5000) });
            if (oeRes.ok) {
              const oe = await oeRes.json();
              if (oe?.title) {
                const parsedOe = extractTitleAndYearFromText(String(oe.title));
                extractedTitle = parsedOe.query;
                targetYear = parsedOe.year;
                platformNote = `Extracted from YouTube video: "${String(oe.title).slice(0, 90)}"`;
              }
            } else {
              platformNote =
                "YouTube metadata was unavailable for this link. Edit the extracted title below if needed.";
            }
          } catch {
            platformNote = "YouTube preview timed out. Enter or confirm the movie title below.";
          }
        }
        // 4. Reddit -> URL comment post slug extraction
        else if (host.includes("reddit.com") || host === "redd.it") {
          platform = "reddit";
          const postMatch = parsed.pathname.match(/\/comments\/[^/]+\/([^/?#]+)/);
          if (postMatch) {
            const parsedSlug = extractTitleAndYearFromText(cleanSlugWords(postMatch[1]));
            extractedTitle = parsedSlug.query;
            targetYear = parsedSlug.year;
            platformNote = "Extracted film clue from Reddit thread URL.";
          }
        }
        // 5. Instagram / X / TikTok -> respect platform restrictions safely
        else if (
          host.includes("instagram.com") ||
          host.includes("twitter.com") ||
          host.includes("x.com") ||
          host.includes("tiktok.com")
        ) {
          platform = host.includes("instagram.com")
            ? "instagram"
            : host.includes("tiktok.com")
            ? "tiktok"
            : "x";
          const fallbackRemainder = extractTitleAndYearFromText(
            rawInput.replace(urlMatch[0], " ")
          );
          if (fallbackRemainder.query && fallbackRemainder.query.length >= 2) {
            extractedTitle = fallbackRemainder.query;
            targetYear = fallbackRemainder.year;
            platformNote = `${platform.toUpperCase()} limits direct scraping; matched using your pasted caption/title hint.`;
          } else {
            extractedTitle = "";
            platformNote = `${platform.toUpperCase()} restricts automated reel/post scraping. Type the movie name mentioned in the post below to match & save instantly.`;
          }
        }
        // 6. Generic IMDb or Editorial Article URL
        else {
          platform = host.includes("imdb.com") ? "imdb" : "link";
          const trailing = parsed.pathname.split("/").filter(Boolean).pop() || "";
          const remainder = rawInput.replace(urlMatch[0], " ").trim();
          const candidateText = remainder || cleanSlugWords(trailing);
          const parsedInfo = extractTitleAndYearFromText(candidateText);
          extractedTitle = parsedInfo.query;
          targetYear = parsedInfo.year;
          if (!extractedTitle || /^tt\d+$/i.test(extractedTitle)) {
            platformNote =
              "Paste any movie title or year alongside an IMDb/article URL to lock the exact TMDB match.";
          }
        }
      } catch {
        // Malformed URL -> fall back to text parsing
      }
    }

    if (!extractedTitle && !directTmdbId && !platformNote) {
      const parsedText = extractTitleAndYearFromText(rawInput);
      extractedTitle = parsedText.query;
      targetYear = parsedText.year;
      targetLanguage = parsedText.language;
    }
  } else {
    const parsedOverride = extractTitleAndYearFromText(overrideQuery);
    extractedTitle = parsedOverride.query;
    targetYear = parsedOverride.year;
    targetLanguage = parsedOverride.language;
  }

  // Query live TMDB via Base44 proxy
  try {
    if (directTmdbId) {
      const detRes = await fetch(BASE44_PROXY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "details", id: directTmdbId }),
        signal: AbortSignal.timeout(7000),
      });
      if (detRes.ok) {
        const movie = await detRes.json();
        if (movie?.title) {
          return NextResponse.json({
            platform,
            sourceUrl,
            extractedTitle: movie.title,
            confidence: "exact",
            platformNote: "Exact TMDB URL match verified.",
            candidates: [movie],
          });
        }
      }
    }

    if (!extractedTitle) {
      return NextResponse.json({
        platform,
        sourceUrl,
        extractedTitle: "",
        confidence: "needs_clarification",
        platformNote:
          platformNote || "Enter a film title (and optional year) to look up candidates.",
        candidates: [],
      });
    }

    const searchRes = await fetch(BASE44_PROXY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "search", query: extractedTitle, page: 1 }),
      signal: AbortSignal.timeout(7000),
    });

    if (!searchRes.ok) {
      return NextResponse.json(
        { error: "Unable to query film catalog right now." },
        { status: 502 }
      );
    }

    const data = await searchRes.json();
    const rawResults = Array.isArray(data?.results) ? data.results : [];
    const ranked = rawResults
      .map((m: any) => ({
        movie: {
          id: m.tmdb_id || m.id,
          tmdb_id: m.tmdb_id || m.id,
          title: m.title || m.name || "Untitled",
          overview: m.overview || "",
          poster_path: m.poster_path || null,
          backdrop_path: m.backdrop_path || null,
          release_date: m.release_date || "",
          vote_average: m.vote_average ?? 0,
          vote_count: m.vote_count ?? 0,
          genre_ids: m.genre_ids || [],
          original_language: m.original_language || undefined,
          runtime: m.runtime || null,
        },
        score: scoreCandidateMatch(m, extractedTitle, targetYear, targetLanguage),
      }))
      .sort((a: any, b: any) => b.score - a.score)
      .slice(0, 6);

    const topScore = ranked[0]?.score || 0;
    const confidence =
      ranked.length === 0
        ? "needs_clarification"
        : topScore >= 95
        ? "exact"
        : topScore >= 60
        ? "high"
        : "medium";

    return NextResponse.json({
      platform,
      sourceUrl,
      extractedTitle,
      confidence,
      platformNote,
      candidates: ranked.map((r: any) => r.movie),
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to resolve film metadata right now. Please try again." },
      { status: 502 }
    );
  }
}
