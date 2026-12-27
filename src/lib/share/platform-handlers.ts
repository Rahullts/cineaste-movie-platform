import type { PlatformHandlerResult, ShareContentKind, SharePlatform } from "./types";
import {
  detectPlatformFromUrl,
  extractUrlsFromText,
  getPlatformLabel,
  sanitizeControlChars,
  validateAndNormalizeShareUrl,
} from "./url-utils";

function cleanSlugWords(rawSlug: string): string {
  try {
    return decodeURIComponent(rawSlug)
      .replace(/[-_+]+/g, " ")
      .replace(/\b(official|trailer|teaser|review|explained|ending|clip|reel|shorts?|movie|film|full|hd|4k)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();
  } catch {
    return rawSlug.replace(/[-_+]+/g, " ").trim();
  }
}

function extractSlugYear(slugText: string): { title: string; year?: number } {
  const m = slugText.match(/\b(19[3-9]\d|20[0-2]\d)\b/);
  const year = m ? Number(m[1]) : undefined;
  const title = slugText.replace(/\b(19[3-9]\d|20[0-2]\d)\b/g, " ").replace(/\s+/g, " ").trim();
  return { title: title || slugText.trim(), year };
}

function stripHtmlTags(rawHtml: string): string {
  return rawHtml
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function extractYouTubeVideoId(parsed: URL): string | null {
  const host = parsed.hostname.toLowerCase();
  if (host === "youtu.be" || host.endsWith(".youtu.be")) {
    const id = parsed.pathname.split("/").filter(Boolean)[0];
    return id && /^[A-Za-z0-9_-]{6,15}$/.test(id) ? id : null;
  }
  const v = parsed.searchParams.get("v");
  if (v && /^[A-Za-z0-9_-]{6,15}$/.test(v)) return v;
  const pathMatch = parsed.pathname.match(/^\/(?:shorts|live|embed|v)\/([A-Za-z0-9_-]{6,15})/);
  return pathMatch ? pathMatch[1] : null;
}

/**
 * Instagram handler — Reel links, public post links, shared captions.
 * Respects platform restrictions: never scrapes private HTML or bypasses login walls.
 */
function handleInstagram(parsed: URL, normalizedUrl: string, sharedText: string): PlatformHandlerResult {
  const path = parsed.pathname.toLowerCase();
  const contentKind: ShareContentKind = path.includes("/reel/") || path.includes("/reels/")
    ? "reel"
    : path.includes("/p/") || path.includes("/tv/") || path.includes("/stories/")
      ? "post"
      : "link";

  const hasCaption = sharedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;
  const isStory = path.includes("/stories/");

  return {
    platform: "instagram",
    platformLabel: "Instagram",
    contentKind,
    normalizedUrl,
    originalUrl: normalizedUrl,
    accessibility: isStory ? "private_or_deleted" : hasCaption ? "limited" : "private_or_deleted",
    note: isStory
      ? "Instagram Stories expire quickly and require login. Share the caption or search the title below."
      : hasCaption
        ? "Instagram limits direct post fetching; CIMA analyzed the caption and text shared with this link."
        : "Instagram does not expose private or Reel captions via public share links. Add the movie title or paste the caption below.",
  };
}

/**
 * YouTube handler — Standard videos and Shorts via official public oEmbed endpoint.
 * Rebuilds a canonical video URL from the validated video ID before calling oEmbed.
 */
async function handleYouTube(parsed: URL, normalizedUrl: string, sharedText: string): Promise<PlatformHandlerResult> {
  const isShort = parsed.pathname.toLowerCase().includes("/shorts/");
  const contentKind: ShareContentKind = isShort ? "short" : "video";
  const videoId = extractYouTubeVideoId(parsed);

  if (!videoId) {
    return {
      platform: "youtube",
      platformLabel: "YouTube",
      contentKind,
      normalizedUrl,
      originalUrl: normalizedUrl,
      accessibility: sharedText.trim() ? "limited" : "private_or_deleted",
      note: "Could not read a video ID from this YouTube link. Using shared text if available.",
    };
  }

  const canonicalUrl = `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
  try {
    const oembedUrl = `https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(canonicalUrl)}`;
    const res = await fetch(oembedUrl, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const data = await res.json().catch(() => null);
      const title = typeof data?.title === "string" ? sanitizeControlChars(data.title, 220) : "";
      const author = typeof data?.author_name === "string" ? sanitizeControlChars(data.author_name, 100) : "";
      const thumb = typeof data?.thumbnail_url === "string" && data.thumbnail_url.startsWith("https://")
        ? data.thumbnail_url
        : null;

      return {
        platform: "youtube",
        platformLabel: "YouTube",
        contentKind,
        normalizedUrl: isShort ? `https://www.youtube.com/shorts/${videoId}` : canonicalUrl,
        originalUrl: normalizedUrl,
        metadataTitle: title || undefined,
        creatorName: author || undefined,
        previewThumbnailUrl: thumb,
        accessibility: "ok",
        note: title
          ? `Read public YouTube ${isShort ? "Short" : "video"} metadata via oEmbed${author ? ` (creator "${author}" excluded from title matching)` : ""}.`
          : `YouTube ${isShort ? "Short" : "video"} did not return a readable title.`,
      };
    }

    if (res.status === 400 || res.status === 401 || res.status === 403 || res.status === 404) {
      return {
        platform: "youtube",
        platformLabel: "YouTube",
        contentKind,
        normalizedUrl,
        originalUrl: normalizedUrl,
        accessibility: "private_or_deleted",
        note: "This YouTube video appears to be private, unlisted/restricted, embed-disabled, or deleted. Search manually below using any shared text.",
      };
    }
  } catch {
    // Timeout or network issue — degrade gracefully
  }

  return {
    platform: "youtube",
    platformLabel: "YouTube",
    contentKind,
    normalizedUrl,
    originalUrl: normalizedUrl,
    accessibility: "limited",
    note: "YouTube metadata could not be reached right now. Matched using any text shared with the link.",
  };
}

/**
 * Telegram handler — Public post URLs & channel links. Ignores channel username as movie title.
 */
function handleTelegram(parsed: URL, normalizedUrl: string, sharedText: string): PlatformHandlerResult {
  const parts = parsed.pathname.split("/").filter(Boolean);
  const isPrivateInvite =
    parts[0]?.startsWith("+") ||
    parts[0] === "joinchat" ||
    parts[0] === "c";

  const channelHandle = !isPrivateInvite && parts.length >= 1 ? parts[0] : undefined;
  const hasText = sharedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;

  return {
    platform: "telegram",
    platformLabel: "Telegram",
    contentKind: "post",
    normalizedUrl,
    originalUrl: normalizedUrl,
    creatorName: channelHandle,
    accessibility: isPrivateInvite ? "private_or_deleted" : hasText ? "limited" : "private_or_deleted",
    note: isPrivateInvite
      ? "Private Telegram channel/invite links cannot be accessed by CIMA. Paste the recommendation text or search manually."
      : hasText
        ? `Analyzed the shared Telegram message${channelHandle ? ` (channel "${channelHandle}" excluded from title matching)` : ""}.`
        : "Telegram links do not expose post body text directly via share URL. Share the message text or search below.",
  };
}

/**
 * X / Twitter handler — Attempts official public oEmbed on canonicalized status URL;
 * gracefully falls back to shared post text when private/protected/blocked.
 */
async function handleX(parsed: URL, normalizedUrl: string, sharedText: string): Promise<PlatformHandlerResult> {
  const match = parsed.pathname.match(/^\/([A-Za-z0-9_]{1,30})\/status\/(\d{5,25})/);
  const authorHandle = match && match[1] !== "i" ? match[1] : undefined;
  const statusId = match?.[2];

  if (statusId) {
    const canonical = `https://twitter.com/${authorHandle || "i"}/status/${statusId}`;
    try {
      const res = await fetch(
        `https://publish.twitter.com/oembed?omit_script=true&url=${encodeURIComponent(canonical)}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(4000),
        }
      );
      if (res.ok) {
        const data = await res.json().catch(() => null);
        const author = typeof data?.author_name === "string" ? sanitizeControlChars(data.author_name, 100) : authorHandle;
        const html = typeof data?.html === "string" ? data.html : "";
        const blockquoteMatch = html.match(/<p[^>]*>([\s\S]*?)<\/p>/i);
        const tweetText = blockquoteMatch
          ? sanitizeControlChars(stripHtmlTags(blockquoteMatch[1]), 1200)
          : "";
        if (tweetText) {
          return {
            platform: "x",
            platformLabel: "X (Twitter)",
            contentKind: "post",
            normalizedUrl,
            originalUrl: normalizedUrl,
            metadataText: tweetText,
            creatorName: author || undefined,
            accessibility: "ok",
            note: `Read public X post text via oEmbed${author ? ` (author "${author}" excluded)` : ""}.`,
          };
        }
      }
    } catch {
      // Fall back to shared text gracefully
    }
  }

  const hasText = sharedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;
  return {
    platform: "x",
    platformLabel: "X (Twitter)",
    contentKind: "post",
    normalizedUrl,
    originalUrl: normalizedUrl,
    creatorName: authorHandle,
    accessibility: hasText ? "limited" : "private_or_deleted",
    note: hasText
      ? "Analyzed the shared X post text."
      : "This X post is protected, unavailable, or omitted its text. Paste the post text or search the movie title below.",
  };
}

/**
 * LinkedIn handler — Respects login wall; extracts clean readable slug only when safe
 * and strips the author prefix (`john-doe-activity-...`) so usernames aren't treated as films.
 */
function handleLinkedIn(parsed: URL, normalizedUrl: string, sharedText: string): PlatformHandlerResult {
  const hasText = sharedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;
  let slugTitle: string | undefined;
  let creatorName: string | undefined;

  const postMatch = parsed.pathname.match(/\/posts\/([a-z0-9\-_]+)-activity-\d+/i);
  if (postMatch?.[1]) {
    // Format is usually "<author-slug>_<first-words-of-post>"
    const parts = postMatch[1].split("_");
    if (parts.length >= 2) {
      creatorName = cleanSlugWords(parts[0]);
      const postWords = cleanSlugWords(parts.slice(1).join(" "));
      if (postWords.length >= 3 && !/^\d+$/.test(postWords)) {
        slugTitle = postWords.slice(0, 80);
      }
    }
  }

  return {
    platform: "linkedin",
    platformLabel: "LinkedIn",
    contentKind: "post",
    normalizedUrl,
    originalUrl: normalizedUrl,
    creatorName,
    slugTitle: !hasText ? slugTitle : undefined,
    accessibility: hasText ? "limited" : slugTitle ? "limited" : "private_or_deleted",
    note: hasText
      ? "LinkedIn requires authentication to fetch posts directly; CIMA analyzed the shared text."
      : slugTitle
        ? "LinkedIn limits direct post reading; extracted a hint from the public post URL."
        : "LinkedIn restricts external reading of posts. Paste the movie name or post text below.",
  };
}

/**
 * Facebook handler — Respects login walls; uses shared text and link clues only.
 */
function handleFacebook(parsed: URL, normalizedUrl: string, sharedText: string): PlatformHandlerResult {
  const isReel = parsed.pathname.toLowerCase().includes("/reel");
  const isVideo = parsed.pathname.toLowerCase().includes("/watch") || parsed.hostname.includes("fb.watch");
  const hasText = sharedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;

  return {
    platform: "facebook",
    platformLabel: "Facebook",
    contentKind: isReel ? "reel" : isVideo ? "video" : "post",
    normalizedUrl,
    originalUrl: normalizedUrl,
    accessibility: hasText ? "limited" : "private_or_deleted",
    note: hasText
      ? "Facebook limits direct scraping; CIMA analyzed the text shared alongside the link."
      : "Facebook restricts access to post/reel contents. Add the movie title or paste the caption below.",
  };
}

/**
 * Dispatches incoming shared payload to the appropriate platform-specific handler.
 * Handles WhatsApp/Telegram forwarded text containing embedded links by recursively
 * inspecting the nested URL while keeping the original messaging context.
 */
export async function runPlatformHandler(input: {
  title?: string;
  text?: string;
  url?: string;
}): Promise<PlatformHandlerResult> {
  const sharedTitle = sanitizeControlChars(input.title || "", 500);
  const sharedText = sanitizeControlChars(input.text || "", 4000);
  const rawUrl = sanitizeControlChars(input.url || "", 2048);

  const combinedText = [sharedTitle, sharedText].filter(Boolean).join("\n");
  const embeddedUrls = extractUrlsFromText(combinedText);
  const looksWhatsAppForwarded =
    /^\s*forwarded(?:\s+many\s+times)?\s*$/im.test(combinedText) ||
    /^\[\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?,?\s+\d{1,2}:\d{2}/m.test(combinedText);

  const candidateUrlString = rawUrl || embeddedUrls[0] || "";

  if (!candidateUrlString) {
    return {
      platform: looksWhatsAppForwarded ? "whatsapp" : "text",
      platformLabel: looksWhatsAppForwarded ? "WhatsApp" : "Shared Note",
      contentKind: looksWhatsAppForwarded ? "message" : "text",
      normalizedUrl: null,
      originalUrl: null,
      accessibility: "no_url",
      note: looksWhatsAppForwarded
        ? "Detected a forwarded message and analyzed the shared movie recommendations."
        : null,
    };
  }

  const validation = validateAndNormalizeShareUrl(candidateUrlString);
  if (!validation.ok || !validation.parsed || !validation.normalizedUrl) {
    return {
      platform: "unsupported",
      platformLabel: "Unsupported Link",
      contentKind: "link",
      normalizedUrl: null,
      originalUrl: candidateUrlString,
      accessibility: "blocked",
      note: validation.reason || "This link format is unsupported or blocked for security.",
      error: validation.reason,
    };
  }

  const parsed = validation.parsed;
  const normalizedUrl = validation.normalizedUrl;
  const platform: SharePlatform = detectPlatformFromUrl(parsed);

  // 1. TMDB direct movie / TV lookup
  if (platform === "tmdb") {
    const movieMatch = parsed.pathname.match(/\/movie\/(\d+)/);
    const tvMatch = parsed.pathname.match(/\/tv\/(\d+)/);
    if (movieMatch) {
      const slugPart = parsed.pathname.match(/\/movie\/\d+-([^/?#]+)/);
      return {
        platform: "tmdb",
        platformLabel: "TMDB",
        contentKind: "movie_page",
        normalizedUrl,
        originalUrl: normalizedUrl,
        directTmdbId: Number(movieMatch[1]),
        directMediaType: "movie",
        slugTitle: slugPart ? cleanSlugWords(slugPart[1]) : undefined,
        accessibility: "ok",
        note: "Direct TMDB movie link detected.",
      };
    }
    if (tvMatch) {
      const slugPart = parsed.pathname.match(/\/tv\/\d+-([^/?#]+)/);
      return {
        platform: "tmdb",
        platformLabel: "TMDB",
        contentKind: "tv_page",
        normalizedUrl,
        originalUrl: normalizedUrl,
        directTmdbId: Number(tvMatch[1]),
        directMediaType: "tv",
        slugTitle: slugPart ? cleanSlugWords(slugPart[1]) : undefined,
        accessibility: "ok",
        note: "Direct TMDB TV series link detected.",
      };
    }
  }

  // 2. Letterboxd
  if (platform === "letterboxd") {
    const filmMatch = parsed.pathname.match(/\/film\/([^/?#]+)/);
    if (filmMatch?.[1]) {
      const { title, year } = extractSlugYear(cleanSlugWords(filmMatch[1]));
      return {
        platform: "letterboxd",
        platformLabel: "Letterboxd",
        contentKind: "movie_page",
        normalizedUrl,
        originalUrl: normalizedUrl,
        slugTitle: title,
        slugYear: year,
        accessibility: "ok",
        note: "Extracted film title from Letterboxd link.",
      };
    }
    return {
      platform: "letterboxd",
      platformLabel: "Letterboxd",
      contentKind: "link",
      normalizedUrl,
      originalUrl: normalizedUrl,
      accessibility: "limited",
      note: "Shortened boxd.it links hide the film slug. Add the movie title below if not detected automatically.",
    };
  }

  // 3. IMDb
  if (platform === "imdb") {
    const idMatch = parsed.pathname.match(/\/title\/(tt\d{5,12})/i);
    if (idMatch?.[1]) {
      return {
        platform: "imdb",
        platformLabel: "IMDb",
        contentKind: "movie_page",
        normalizedUrl,
        originalUrl: normalizedUrl,
        directImdbId: idMatch[1].toLowerCase(),
        accessibility: "ok",
        note: `Direct IMDb title ID (${idMatch[1].toLowerCase()}) detected.`,
      };
    }
  }

  // 4. YouTube Videos & Shorts
  if (platform === "youtube") {
    return await handleYouTube(parsed, normalizedUrl, combinedText);
  }

  // 5. Instagram Reels & Posts
  if (platform === "instagram") {
    return handleInstagram(parsed, normalizedUrl, combinedText);
  }

  // 6. WhatsApp links — check for nested target URLs in shared text or `?text=` query
  if (platform === "whatsapp") {
    const waTextParam = parsed.searchParams.get("text") || "";
    const combinedWa = [sharedText, waTextParam].filter(Boolean).join("\n");
    const waEmbedded = extractUrlsFromText(combinedWa);
    const nested =
      embeddedUrls.find((u) => u !== candidateUrlString) ||
      waEmbedded.find((u) => u !== candidateUrlString);
    if (nested) {
      const inner = await runPlatformHandler({ text: combinedWa, title: sharedTitle, url: nested });
      return {
        ...inner,
        nestedUrl: nested,
        metadataText: inner.metadataText || (waTextParam ? sanitizeControlChars(waTextParam, 1200) : undefined),
        note: inner.note
          ? `Shared via WhatsApp · ${inner.note}`
          : "Extracted link from WhatsApp message.",
      };
    }
    const cleanWaText =
      waTextParam.trim().length >= 5 || !sharedText.replace(/https?:\/\/\S+/gi, "").trim()
        ? sanitizeControlChars(waTextParam, 1200)
        : "";
    return {
      platform: "whatsapp",
      platformLabel: "WhatsApp",
      contentKind: "message",
      normalizedUrl,
      originalUrl: normalizedUrl,
      metadataText: cleanWaText || undefined,
      accessibility: combinedWa.replace(/https?:\/\/\S+/gi, "").trim() ? "limited" : "no_url",
      note: "Analyzed shared WhatsApp message text.",
    };
  }

  // 7. Telegram public posts & channels
  if (platform === "telegram") {
    const nested = embeddedUrls.find((u) => u !== candidateUrlString);
    const tg = handleTelegram(parsed, normalizedUrl, combinedText);
    if (nested) {
      const inner = await runPlatformHandler({ text: sharedText, title: sharedTitle, url: nested });
      if (inner.accessibility === "ok") {
        return {
          ...inner,
          nestedUrl: nested,
          note: `Shared via Telegram · ${inner.note || ""}`.trim(),
        };
      }
    }
    return tg;
  }

  // 8. X / Twitter
  if (platform === "x") {
    return await handleX(parsed, normalizedUrl, combinedText);
  }

  // 9. LinkedIn
  if (platform === "linkedin") {
    return handleLinkedIn(parsed, normalizedUrl, combinedText);
  }

  // 10. Facebook
  if (platform === "facebook") {
    return handleFacebook(parsed, normalizedUrl, combinedText);
  }

  // 11. Reddit
  if (platform === "reddit") {
    const postMatch = parsed.pathname.match(/\/comments\/[^/]+\/([^/?#]+)/);
    if (postMatch?.[1]) {
      const { title, year } = extractSlugYear(cleanSlugWords(postMatch[1]));
      return {
        platform: "reddit",
        platformLabel: "Reddit",
        contentKind: "post",
        normalizedUrl,
        originalUrl: normalizedUrl,
        slugTitle: title,
        slugYear: year,
        accessibility: "ok",
        note: "Extracted title clues from Reddit thread URL.",
      };
    }
  }

  // 12. TikTok
  if (platform === "tiktok") {
    const hasText = combinedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;
    return {
      platform: "tiktok",
      platformLabel: "TikTok",
      contentKind: "video",
      normalizedUrl,
      originalUrl: normalizedUrl,
      accessibility: hasText ? "limited" : "private_or_deleted",
      note: hasText
        ? "TikTok limits direct scraping; matched using the shared caption/text."
        : "TikTok restricts automated access. Paste the movie name mentioned in the video below.",
    };
  }

  // 13. Generic public web link — extract safe readable slug without fetching arbitrary HTML (SSRF-safe)
  const GENERIC_ROUTE_SLUGS = new Set([
    "watch", "video", "videos", "post", "posts", "reel", "reels", "short", "shorts",
    "share", "shared", "status", "article", "articles", "story", "stories", "feed",
    "home", "index", "login", "signin", "signup", "profile", "about", "page", "view",
    "embed", "live", "link", "redirect", "news", "blog", "clip", "clips",
  ]);
  const segments = parsed.pathname.split("/").filter(Boolean);
  const lastSeg = segments.pop() || "";
  const cleanedLast = cleanSlugWords(lastSeg).toLowerCase();
  const hasMeaningfulSlug =
    lastSeg.length >= 3 &&
    !/^\d+$/.test(lastSeg) &&
    !/^[a-f0-9]{16,}$/i.test(lastSeg) &&
    !GENERIC_ROUTE_SLUGS.has(cleanedLast);
  const { title: slugTitle, year: slugYear } = hasMeaningfulSlug
    ? extractSlugYear(cleanSlugWords(lastSeg))
    : { title: "", year: undefined };
  const hasText = combinedText.replace(/https?:\/\/\S+/gi, "").trim().length >= 2;

  return {
    platform: "link",
    platformLabel: getPlatformLabel("link"),
    contentKind: "link",
    normalizedUrl,
    originalUrl: normalizedUrl,
    slugTitle: slugTitle || undefined,
    slugYear,
    accessibility: hasText || slugTitle ? "limited" : "private_or_deleted",
    note: hasText
      ? "Analyzed the shared title and text alongside this link."
      : slugTitle
        ? "Inferred a title hint from the link path. Confirm or refine below."
        : "This source did not include readable movie text. Search manually below.",
  };
}
