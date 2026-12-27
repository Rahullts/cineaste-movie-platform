import type { SharePlatform } from "./types";

const MAX_URL_LEN = 2048;

const TRACKING_QUERY_PARAMS = new Set([
  "fbclid",
  "gclid",
  "dclid",
  "msclkid",
  "igsh",
  "igshid",
  "si",
  "pp",
  "feature",
  "ref",
  "ref_src",
  "ref_url",
  "s",
  "t",
  "share_id",
  "share",
  "mibextid",
  "sfnsn",
  "rdid",
  "context",
  "app",
  "src",
  "mc_cid",
  "mc_eid",
]);

/**
 * Spec-compliant exact or dot-suffix hostname check (avoids prefix/substring spoofing
 * such as `youtube.com.attacker.example` or `evil-youtube.com`).
 */
export function hostMatchesDomain(hostname: string, domain: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/\.$/, "");
  const d = domain.trim().toLowerCase().replace(/\.$/, "");
  if (!h || !d) return false;
  return h === d || h.endsWith(`.${d}`);
}

function parseIpv4Octets(hostname: string): number[] | null {
  const parts = hostname.split(".");
  if (parts.length !== 4) return null;
  const nums = parts.map((p) => (/^\d{1,3}$/.test(p) ? Number(p) : -1));
  if (nums.some((n) => n < 0 || n > 255)) return null;
  return nums;
}

/**
 * Rejects loopback, link-local, RFC1918 private, and non-public IP/hostnames
 * to prevent SSRF and unsafe redirects.
 */
export function isPrivateOrBlockedHost(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!h) return true;

  if (
    h === "localhost" ||
    h.endsWith(".localhost") ||
    h.endsWith(".local") ||
    h.endsWith(".internal") ||
    h.endsWith(".home.arpa") ||
    h === "0.0.0.0" ||
    h === "::" ||
    h === "::1" ||
    h.startsWith("fe80:") ||
    h.startsWith("fc") ||
    h.startsWith("fd") ||
    h.startsWith("::ffff:127.") ||
    h.startsWith("::ffff:10.") ||
    h.startsWith("::ffff:192.168.") ||
    h.startsWith("::ffff:169.254.") ||
    h.startsWith("::ffff:0.")
  ) {
    return true;
  }

  // Block integer/hex/octal obfuscated IPv4 literals (e.g. 2130706433 or 0x7f000001)
  if (/^\d+$/.test(h) || /^0x[0-9a-f]+$/i.test(h)) {
    return true;
  }

  const ipv4 = parseIpv4Octets(h);
  if (ipv4) {
    const [a, b] = ipv4;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // Carrier-grade NAT
    if (a >= 224) return true; // Multicast / reserved
  }

  // Require at least one dot in public domain names
  if (!h.includes(".") && !h.includes(":")) {
    return true;
  }

  return false;
}

export function sanitizeControlChars(value: string, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, maxLen);
}

/**
 * Extracts http(s) URLs from shared text while trimming trailing sentence punctuation.
 */
export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const matches = text.match(/https?:\/\/[^\s<>"'`]+/gi) || [];
  const cleaned: string[] = [];
  const seen = new Set<string>();
  for (const raw of matches) {
    const trimmed = raw.replace(/[.,;:!?)\]}]+$/g, "").trim();
    if (!trimmed || seen.has(trimmed)) continue;
    seen.add(trimmed);
    cleaned.push(trimmed);
    if (cleaned.length >= 6) break;
  }
  return cleaned;
}

export interface ValidatedShareUrl {
  ok: boolean;
  originalUrl: string;
  normalizedUrl: string | null;
  parsed: URL | null;
  reason?: string;
}

/**
 * Strictly validates and normalizes an incoming shared URL.
 * Strips tracking query parameters, rejects dangerous schemes, credentials, and private hosts.
 */
export function validateAndNormalizeShareUrl(rawUrl: string): ValidatedShareUrl {
  const originalUrl = sanitizeControlChars(rawUrl, MAX_URL_LEN);
  if (!originalUrl) {
    return { ok: false, originalUrl: "", normalizedUrl: null, parsed: null, reason: "Empty URL." };
  }

  let candidate = originalUrl;
  // Handle bare domain links pasted without scheme (only for known safe patterns)
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(candidate)) {
    if (/^(www\.)?(instagram|youtube|youtu\.be|t\.me|x\.com|twitter|facebook|fb\.watch|linkedin|letterboxd|boxd\.it|imdb|themoviedb|reddit)\b/i.test(candidate)) {
      candidate = `https://${candidate}`;
    }
  }

  let parsed: URL;
  try {
    parsed = new URL(candidate);
  } catch {
    return {
      ok: false,
      originalUrl,
      normalizedUrl: null,
      parsed: null,
      reason: "Invalid or malformed URL.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      ok: false,
      originalUrl,
      normalizedUrl: null,
      parsed: null,
      reason: `Unsupported URL scheme (${parsed.protocol}). Only HTTP/HTTPS links are allowed.`,
    };
  }

  if (parsed.username || parsed.password) {
    return {
      ok: false,
      originalUrl,
      normalizedUrl: null,
      parsed: null,
      reason: "URLs containing embedded credentials are blocked for security.",
    };
  }

  if (isPrivateOrBlockedHost(parsed.hostname)) {
    return {
      ok: false,
      originalUrl,
      normalizedUrl: null,
      parsed: null,
      reason: "Local, loopback, and private network URLs are not allowed.",
    };
  }

  // Upgrade http -> https for known HTTPS platforms when normalizing display/fetch URL
  parsed.hash = "";
  const keysToDelete: string[] = [];
  parsed.searchParams.forEach((_val, key) => {
    const k = key.toLowerCase();
    if (k.startsWith("utm_") || TRACKING_QUERY_PARAMS.has(k)) {
      keysToDelete.push(key);
    }
  });
  for (const k of keysToDelete) {
    parsed.searchParams.delete(k);
  }

  // Strip trailing slash for non-root paths consistently
  if (parsed.pathname.length > 1 && parsed.pathname.endsWith("/")) {
    parsed.pathname = parsed.pathname.slice(0, -1);
  }

  return {
    ok: true,
    originalUrl,
    normalizedUrl: parsed.toString(),
    parsed,
  };
}

/**
 * Classifies a validated URL hostname into its canonical source platform.
 */
export function detectPlatformFromUrl(parsed: URL | null): SharePlatform {
  if (!parsed) return "text";
  const host = parsed.hostname.toLowerCase();

  if (hostMatchesDomain(host, "instagram.com") || hostMatchesDomain(host, "instagr.am")) {
    return "instagram";
  }
  if (
    hostMatchesDomain(host, "youtube.com") ||
    hostMatchesDomain(host, "youtu.be") ||
    hostMatchesDomain(host, "youtube-nocookie.com")
  ) {
    return "youtube";
  }
  if (hostMatchesDomain(host, "whatsapp.com") || hostMatchesDomain(host, "wa.me")) {
    return "whatsapp";
  }
  if (
    hostMatchesDomain(host, "t.me") ||
    hostMatchesDomain(host, "telegram.me") ||
    hostMatchesDomain(host, "telegram.dog")
  ) {
    return "telegram";
  }
  if (
    hostMatchesDomain(host, "x.com") ||
    hostMatchesDomain(host, "twitter.com") ||
    hostMatchesDomain(host, "fxtwitter.com") ||
    hostMatchesDomain(host, "vxtwitter.com")
  ) {
    return "x";
  }
  if (hostMatchesDomain(host, "linkedin.com") || hostMatchesDomain(host, "lnkd.in")) {
    return "linkedin";
  }
  if (
    hostMatchesDomain(host, "facebook.com") ||
    hostMatchesDomain(host, "fb.watch") ||
    hostMatchesDomain(host, "fb.com")
  ) {
    return "facebook";
  }
  if (hostMatchesDomain(host, "themoviedb.org")) {
    return "tmdb";
  }
  if (hostMatchesDomain(host, "letterboxd.com") || hostMatchesDomain(host, "boxd.it")) {
    return "letterboxd";
  }
  if (hostMatchesDomain(host, "imdb.com")) {
    return "imdb";
  }
  if (hostMatchesDomain(host, "reddit.com") || hostMatchesDomain(host, "redd.it")) {
    return "reddit";
  }
  if (hostMatchesDomain(host, "tiktok.com") || hostMatchesDomain(host, "vm.tiktok.com")) {
    return "tiktok";
  }

  return "link";
}

export function getPlatformLabel(platform: SharePlatform): string {
  switch (platform) {
    case "instagram":
      return "Instagram";
    case "youtube":
      return "YouTube";
    case "whatsapp":
      return "WhatsApp";
    case "telegram":
      return "Telegram";
    case "x":
      return "X (Twitter)";
    case "linkedin":
      return "LinkedIn";
    case "facebook":
      return "Facebook";
    case "letterboxd":
      return "Letterboxd";
    case "tmdb":
      return "TMDB";
    case "imdb":
      return "IMDb";
    case "reddit":
      return "Reddit";
    case "tiktok":
      return "TikTok";
    case "link":
      return "Web Link";
    case "text":
      return "Shared Note";
    case "unsupported":
      return "Unsupported Link";
  }
}

/**
 * Prevents open redirects when returning from authentication or share flows.
 */
export function sanitizeInternalPath(candidate: string | null | undefined, fallback = "/dashboard"): string {
  if (!candidate || typeof candidate !== "string") return fallback;
  const trimmed = candidate.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

/**
 * Deterministic fingerprint usable identically in browser, Service Worker, and Node
 * for deduplicating repeated share intents without storing sensitive raw text in logs.
 */
export function computeShareFingerprint(input: {
  title?: string;
  text?: string;
  url?: string;
  mediaMeta?: Array<{ name: string; type: string; size: number }>;
}): string {
  const raw = JSON.stringify({
    t: (input.title || "").trim().toLowerCase(),
    x: (input.text || "").trim().toLowerCase(),
    u: (input.url || "").trim(),
    m: (input.mediaMeta || []).map((f) => `${f.name}:${f.type}:${f.size}`),
  });
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}
