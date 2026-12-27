import type { MediaType } from "@/types";
import type { ExtractedTitleQuery, TextAnalysisResult } from "./types";

const MAX_QUERIES = 12;

/**
 * High-precision abbreviations & common cinema shorthand mapped to canonical titles.
 * Deliberately excludes overly ambiguous 2-letter acronyms unless contextually matched.
 */
const TITLE_ABBREVIATIONS: Record<string, { title: string; year?: number; language?: string; mediaType?: MediaType }> = {
  lotr: { title: "The Lord of the Rings" },
  bttf: { title: "Back to the Future", year: 1985 },
  eeaao: { title: "Everything Everywhere All at Once", year: 2022 },
  br2049: { title: "Blade Runner 2049", year: 2017 },
  tdk: { title: "The Dark Knight", year: 2008 },
  tdkr: { title: "The Dark Knight Rises", year: 2012 },
  shawshank: { title: "The Shawshank Redemption", year: 1994 },
  potc: { title: "Pirates of the Caribbean" },
  rotk: { title: "The Lord of the Rings: The Return of the King", year: 2003 },
  fotr: { title: "The Lord of the Rings: The Fellowship of the Ring", year: 2001 },
  aot: { title: "Attack on Titan", mediaType: "tv" },
  fmab: { title: "Fullmetal Alchemist: Brotherhood", mediaType: "tv" },
  hxh: { title: "Hunter x Hunter", mediaType: "tv" },
  jjk: { title: "Jujutsu Kaisen", mediaType: "tv" },
  bcs: { title: "Better Call Saul", mediaType: "tv" },
  got: { title: "Game of Thrones", mediaType: "tv" },
  himym: { title: "How I Met Your Mother", mediaType: "tv" },
  tbbt: { title: "The Big Bang Theory", mediaType: "tv" },
  atla: { title: "Avatar: The Last Airbender", mediaType: "tv" },
  ddlj: { title: "Dilwale Dulhania Le Jayenge", year: 1995, language: "hi" },
  k3g: { title: "Kabhi Khushi Kabhie Gham", year: 2001, language: "hi" },
  znmd: { title: "Zindagi Na Milegi Dobara", year: 2011, language: "hi" },
  gow: { title: "Gangs of Wasseypur", year: 2012, language: "hi" },
  ykj: { title: "Yeh Jawaani Hai Deewani", year: 2013, language: "hi" },
  yjhd: { title: "Yeh Jawaani Hai Deewani", year: 2013, language: "hi" },
  vtv: { title: "Vinnaithaandi Varuvaayaa", year: 2010, language: "ta" },
  okk: { title: "O Kadhal Kanmani", year: 2015, language: "ta" },
  ps1: { title: "Ponniyin Selvan: I", year: 2022, language: "ta" },
  "ps-1": { title: "Ponniyin Selvan: I", year: 2022, language: "ta" },
  ps2: { title: "Ponniyin Selvan: II", year: 2023, language: "ta" },
  "ps-2": { title: "Ponniyin Selvan: II", year: 2023, language: "ta" },
  kgf: { title: "K.G.F: Chapter 1", year: 2018, language: "kn" },
  "kgf 2": { title: "K.G.F: Chapter 2", year: 2022, language: "kn" },
  kgf2: { title: "K.G.F: Chapter 2", year: 2022, language: "kn" },
  rrr: { title: "RRR", year: 2022, language: "te" },
  svsc: { title: "Seethamma Vakitlo Sirimalle Chettu", year: 2013, language: "te" },
  enpt: { title: "Enai Noki Paayum Thota", year: 2019, language: "ta" },
  vp: { title: "Vaaranam Aayiram", year: 2008, language: "ta" },
  kumbalangi: { title: "Kumbalangi Nights", year: 2019, language: "ml" },
  memento: { title: "Memento", year: 2000, language: "en" },
};

const LANGUAGE_PATTERNS: Array<{ regex: RegExp; code: string; label: string }> = [
  { regex: /\b(tamil|kollywood)\b/i, code: "ta", label: "tamil" },
  { regex: /\b(malayalam|mollywood)\b/i, code: "ml", label: "malayalam" },
  { regex: /\b(telugu|tollywood)\b/i, code: "te", label: "telugu" },
  { regex: /\b(kannada|sandalwood)\b/i, code: "kn", label: "kannada" },
  { regex: /\b(hindi|bollywood)\b/i, code: "hi", label: "hindi" },
  { regex: /\b(bengali|tollygunge)\b/i, code: "bn", label: "bengali" },
  { regex: /\bmarathi\b/i, code: "mr", label: "marathi" },
  { regex: /\bpunjabi\b/i, code: "pa", label: "punjabi" },
  { regex: /\b(korean|k-?drama|south korean)\b/i, code: "ko", label: "korean" },
  { regex: /\b(japanese|anime)\b/i, code: "ja", label: "japanese" },
  { regex: /\bfrench\b/i, code: "fr", label: "french" },
  { regex: /\bspanish\b/i, code: "es", label: "spanish" },
  { regex: /\bgerman\b/i, code: "de", label: "german" },
  { regex: /\bitalian\b/i, code: "it", label: "italian" },
  { regex: /\benglish|hollywood\b/i, code: "en", label: "english" },
];

const TV_HINT_REGEX =
  /\b(tv\s*series|tv\s*show|web\s*series|mini\s*-?\s*series|limited\s*series|k-?\s*drama|drama\s*series|anime\s*series|season\s*\d+|s\d{1,2}\s*e\d{1,2}|ep(?:isode)?\.?\s*\d+|finale|pilot|all\s+seasons|binge\s*watch\s*(?:this\s*)?(?:show|series))\b/i;

const EPISODE_HINT_REGEX = /\b(S\d{1,2}\s*E\d{1,2}|Season\s+\d+(?:\s*(?:,|-|·)?\s*Episode\s+\d+)?|Episode\s+\d+|Ep\.?\s*\d+)\b/i;

/**
 * Hashtags that are generic discovery/engagement/spam tags rather than film titles.
 */
const GENERIC_HASHTAGS = new Set([
  "fyp", "foryou", "foryoupage", "viral", "viralvideo", "trending", "trendingreels",
  "explore", "explorepage", "reels", "reel", "reelsinstagram", "reelitfeelit",
  "instareels", "instagram", "shorts", "short", "youtubeshorts", "youtube", "ytshorts",
  "tiktok", "x", "twitter", "linkedin", "facebook", "telegram", "whatsapp",
  "movie", "movies", "film", "films", "cinema", "cinematic", "cinephile", "movielover",
  "moviereview", "movierecommendation", "movierecommendations", "filmrecommendation",
  "mustwatch", "watchthis", "watchlist", "recommendation", "recommendations", "review",
  "reviews", "explained", "endingexplained", "trailer", "teaser", "clip", "scene",
  "edit", "edits", "movieedit", "status", "whatsappstatus", "bgm", "music", "song",
  "songs", "audio", "soundtrack", "score", "ost", "lofi", "slowed", "reverb",
  "follow", "followformore", "like", "share", "comment", "subscribe", "linkinbio",
  "netflix", "primevideo", "amazonprime", "hotstar", "disneyplus", "sonyliv", "zee5",
  "appletv", "hbo", "max", "hulu", "mubi", "crunchyroll", "ott", "streaming",
  "kollywood", "tollywood", "mollywood", "bollywood", "sandalwood", "hollywood",
  "tamil", "tamilmovie", "tamilmovies", "tamilcinema", "telugu", "telugumovie",
  "telugumovies", "malayalam", "malayalammovie", "malayalammovies", "hindi",
  "hindimovie", "hindimovies", "kannada", "korean", "kdrama", "japanese", "anime",
  "thriller", "psychologicalthriller", "horror", "action", "comedy", "drama",
  "romance", "scifi", "mystery", "crime", "suspense", "plottwist", "twist",
  "nonlinear", "masterpiece", "underrated", "hidden", "hiddengem", "hiddengems",
  "classic", "goat", "bestmovie", "bestmovies", "top5", "top10", "part1", "part2",
  "ad", "sponsored", "promo", "promotion", "giveaway", "collab", "paidpartnership",
]);

/**
 * Words/phrases that never constitute a standalone movie title.
 */
const JUNK_LINE_PATTERNS: RegExp[] = [
  /^(forwarded|forwarded many times)$/i,
  /^(follow|subscribe|like|share|comment|save|dm|tag|link\s+in\s+bio|swipe\s+up|click\s+the\s+link)\b/i,
  /^(bgm|music|song|track|audio|sound|soundtrack|vc|video\s*credit|edit(?:ed)?\s*by|credit(?:s)?|source|courtesy|channel|page|admin)\s*[:\-–—]/i,
  /^(ad|sponsored|promo|paid\s+partnership|discount|offer|use\s+code|coupon)\b/i,
  /^(watch\s+(?:it|this|now|at\s+least\s+once)|highly\s+recommended|must\s+watch|don'?t\s+miss|drop\s+your|what\s+do\s+you\s+think|tell\s+me\s+in\s+the\s+comments|agree\??|thank\s+me\s+later|you\s+won'?t\s+regret)\b/i,
  /^(join\s+our|telegram\s+channel|whatsapp\s+group|more\s+updates)\b/i,
  /^(one\s+of\s+the\s+best|best\s+movies?|top\s+\d+|here\s+are|my\s+top|list\s+of|movies?\s+you\s+(?:must|should|need\s+to)\s+watch)\b/i,
  /^[\p{P}\p{S}\s]+$/u,
];

const DESCRIPTOR_STOPWORDS = new Set([
  "the", "and", "for", "that", "this", "with", "from", "your", "have", "more", "what",
  "about", "into", "just", "like", "very", "best", "one", "most", "ever", "made",
  "watch", "watching", "watched", "must", "should", "need", "once", "least", "movie",
  "movies", "film", "films", "cinema", "show", "series", "reel", "short", "shorts",
  "video", "post", "link", "check", "out", "really", "actually", "literally", "totally",
  "absolutely", "never", "will", "would", "could", "can", "you", "they", "them", "their",
  "there", "here", "when", "where", "which", "while", "whose", "been", "being", "were",
  "was", "are", "is", "it", "its", "of", "in", "on", "at", "to", "a", "an", "or", "if",
  "so", "no", "not", "but", "by", "as", "my", "our", "his", "her", "good", "great",
  "amazing", "awesome", "insane", "crazy", "mind", "blowing", "recommend", "recommended",
  "recommendation", "recommendations", "review", "ending", "explained", "spoiler", "free",
  "spoilers", "guy", "guys", "everyone", "bro", "dude", "friend", "sent", "shared",
  "forward", "forwarded", "please", "drop", "comment", "comments", "follow", "subscribe",
  "like", "share", "save", "later", "tonight", "weekend", "time", "wait", "miss",
  "don", "dont", "did", "does", "all", "some", "any", "few", "many", "much", "top",
]);

const KNOWN_DESCRIPTOR_MOTIFS = [
  "nonlinear",
  "non-linear",
  "reverse chronological",
  "psychological",
  "thriller",
  "mystery",
  "memory loss",
  "amnesia",
  "polaroid",
  "tattoo",
  "time loop",
  "time travel",
  "wormhole",
  "plot twist",
  "unpredictable",
  "mind-bending",
  "neo-noir",
  "detective",
  "serial killer",
  "heist",
  "survival",
  "true story",
  "biopic",
  "folk horror",
  "courtroom",
  "anthology",
  "revenge",
  "dystopian",
  "sci-fi",
  "cyberpunk",
  "romance",
  "nostalgic",
  "coming of age",
  "class satire",
  "dark comedy",
  "slow burn",
  "found footage",
  "horror",
  "slasher",
  "supernatural",
  "zombie",
  "apocalyptic",
  "space",
  "alien",
  "linguist",
  "cave",
  "prison",
  "war",
  "gangster",
  "mafia",
  "sports",
  "chess",
  "music",
  "musical",
  "whodunit",
  "murder",
];

function stripEmojisAndFormatting(text: string): string {
  return text
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, " ")
    .replace(/[•▪▸►◆◇★☆✓✔→⇒]+/g, " • ")
    .replace(/\r\n/g, "\n");
}

function stripWhatsAppAndChatPrefixes(text: string): string {
  return text
    .replace(/^\s*(?:Forwarded(?:\s+many\s+times)?)\s*\n+/gim, "")
    // Strip "[24/12, 9:15 PM] Name:" or "24/12/2026, 21:15 - Name:"
    .replace(/^\[?\d{1,2}[\/.\-]\d{1,2}(?:[\/.\-]\d{2,4})?,?\s+\d{1,2}:\d{2}(?:\s*[APap][Mm])?\]?\s*(?:-\s*)?[^:\n]{1,40}:\s*/gm, "")
    .trim();
}

function normalizeForCompare(str: string): string {
  return str
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function isCreatorName(candidate: string, creators: Set<string>): boolean {
  const nc = normalizeForCompare(candidate);
  if (!nc) return true;
  for (const cr of creators) {
    const ncr = normalizeForCompare(cr);
    if (!ncr) continue;
    if (nc === ncr) return true;
    // Also catch handle-like matches without spaces (e.g. "cinephile_raj" vs "cinephile raj")
    if (nc.replace(/\s+/g, "") === ncr.replace(/\s+/g, "")) return true;
  }
  return false;
}

function extractYearFromSnippet(text: string): number | undefined {
  // Prefer parenthesized years first: "(2024)" or "[2019]"
  const paren = text.match(/[\[(]\s*(19[2-9]\d|20[0-2]\d)\s*[\])]/);
  if (paren) return Number(paren[1]);

  // Avoid confusing standalone numeric film titles like "1917" with a release year hint
  const trimmed = text.trim();
  if (/^(19[2-9]\d|20[0-2]\d)$/.test(trimmed)) return undefined;

  const bare = text.match(/\b(19[3-9]\d|20[0-2]\d)\b/);
  if (!bare) return undefined;
  // Don't treat "1917" as year if it looks like the movie title ("Watch 1917")
  const y = Number(bare[1]);
  if (y === 1917 && /\b(?:watch|movie|film|review)\s+1917\b/i.test(text) && !/\(1917\)/.test(text)) {
    return undefined;
  }
  return y;
}

function extractLanguageFromText(text: string): string | undefined {
  for (const lang of LANGUAGE_PATTERNS) {
    if (lang.regex.test(text)) return lang.code;
  }
  return undefined;
}

function extractPeopleHints(text: string, creators: Set<string>): string[] {
  const found: string[] = [];
  const seen = new Set<string>();
  const push = (raw: string) => {
    const clean = raw
      .replace(/[#@]\w+/g, "")
      .replace(/\s*(?:and|&|with|in|from|movie|film|series|on|at|for|who|which|that)\b.*$/i, "")
      .replace(/[^\p{L}\p{M}\s.'-]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
    if (clean.length < 3 || clean.length > 48) return;
    if (isCreatorName(clean, creators)) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    // Reject obvious generic words
    if (/^(this|that|him|her|them|someone|best|great|watch|lead|actor|director)$/i.test(key)) return;
    seen.add(key);
    found.push(clean);
  };

  const patterns = [
    /\b(?:directed\s+by|dir\.?\s*(?:by)?|a\s+film\s+by|filmmaker)\s+([A-Z][\p{L}.'-]+(?:\s+[A-Z][\p{L}.'-]+){0,3})/gu,
    /\b(?:starring|featuring|feat\.?|ft\.?|lead\s+actor|actor|actress|cast\s*:)\s+([A-Z][\p{L}.'-]+(?:\s+[A-Z][\p{L}.'-]+){0,3})/gu,
    /\b([A-Z][\p{L}.'-]+\s+[A-Z][\p{L}.'-]+(?:\s+[A-Z][\p{L}.'-]+)?)\s+(?:movie|film|masterpiece|thriller|starrer|director)/gu,
  ];

  for (const pat of patterns) {
    let m: RegExpExecArray | null;
    while ((m = pat.exec(text)) !== null) {
      if (m[1]) push(m[1]);
    }
  }

  return found.slice(0, 4);
}

function cleanCandidateTitle(raw: string): string {
  let out = raw
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[@][\w.]+/g, " ")
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/^\s*(?:\d{1,2}\s*[.)\-–—:]|\-|\*|•)\s*/, "")
    // Strip leading conversational / editorial labels (e.g. "Today's pick:", "Weekend recommendation:", "Check out ...")
    .replace(
      /^\s*(?:(?:today'?s|tonight'?s|weekend|daily|weekly|my|top|quick|honest)\s+(?:pick|rec(?:ommendation)?|movie|film|show|series|watch(?:list)?|review|suggestion)\s*[:\-–—]?\s*)+/i,
      ""
    )
    .replace(
      /^\s*(?:(?:cannot|can'?t)\s+stop\s+thinking\s+about|check\s+out|just\s+(?:saw|watched|finished)|finally\s+watched|you\s+(?:must|should|need\s+to)\s+watch|please\s+watch|go\s+watch|don'?t\s+miss|highly\s+recommend(?:ed)?|recommend(?:ed)?(?:\s+watching)?|have\s+you\s+seen|now\s+watching|rewatch(?:ing)?|watch(?:ing)?|saw|title|movie|film|series|show|name|called|named|try|pick\s+of\s+the\s+day)\s*[:\-–—]?\s+/i,
      ""
    )
    // Strip trailing person / platform / commentary clauses so titles stay crisp
    .replace(
      /\s+(?:starring|directed\s+by|dir\.?\s*by|dir\.|featuring|feat\.?|ft\.?|lead\s+actor|with\s+[A-Z]|on\s+(?:netflix|prime\s+video|amazon\s+prime|disney\+|hotstar|sonyliv|zee5|apple\s+tv\+|mubi|hulu|max)|tonight\b|today\b|this\s+weekend\b|right\s+now\b|at\s+least\s+once\b|before\s+you\b|in\s+theat(?:er|re)s?\b).*$/i,
      ""
    )
    .replace(/\s*,\s*(?:brilliant|insane|amazing|incredible|unbelievable|mind-?blowing|masterpiece|goosebumps|must|don'?t|one\s+of|so\s+good|worth|definitely|hands\s+down).*$/i, "")
    // Drop short generic left-hand label before colon (e.g. "Weekend : Interstellar" -> "Interstellar")
    .replace(/^\s*(?:weekend|today'?s|tonight'?s|daily|pick|rec|note|tip|spoiler|update|fyi|reminder|must\s*watch)\s*:\s*/i, "")
    .replace(
      /\b(?:official|trailer|teaser|review|explained|ending\s+explained|breakdown|recap|reaction|full\s+movie|hd|4k|1080p|720p|bluray|dual\s+audio|english\s+sub(?:s|titles)?|must\s+watch|watch\s+this|recommended|recommendation|short|shorts|reel|reels|video|clip|edit|status|bgm|netflix|prime\s+video|amazon\s+prime|disney\+|hotstar|sonyliv|zee5|apple\s+tv\+|mubi)\b/gi,
      " "
    )
    .replace(/[\[(]\s*(?:19[2-9]\d|20[0-2]\d)\s*[\])]/g, " ")
    // Strip trailing bare release year (e.g. "Drishyam 2015" -> "Drishyam") while preserving pure year titles like "1917"
    .replace(/(\S.*)\s+\b(?:19[3-9]\d|20[0-2]\d)\b(?=\s|$)/g, "$1")
    .replace(/\b(?:tamil|malayalam|telugu|kannada|hindi|bengali|marathi|punjabi|korean|japanese|french|spanish|german|italian|english|bollywood|kollywood|tollywood|mollywood|sandalwood|hollywood|movie|film|series|tv\s*show|web\s*series|season\s*\d+|s\d{1,2}e\d{1,2}|ep\.?\s*\d+|episode\s*\d+)\b/gi, " ")
    .replace(/^["'“”‘’«»`]+|["'“”‘’«»`]+$/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[.,;:!?\-–—|]+|[.,;:!?\-–—|]+$/g, "")
    .trim();

  // Strip leftover trailing punctuation/label artifacts like "Interstellar :" or "Movie: Foo"
  out = out.replace(/^\s*(?:pick|rec|watch|film|movie|title|show|series)\s*:\s*/i, "").trim();
  return out;
}

function isReasonableTitleCandidate(title: string, creators: Set<string>): boolean {
  if (!title) return false;
  if (title.length > 72) return false;
  if (isCreatorName(title, creators)) return false;
  if (JUNK_LINE_PATTERNS.some((p) => p.test(title))) return false;
  // Allow short iconic numeric/alphanumeric titles like "96", "3", "7", "Up", "It", "Her", "RRR", "KGF", "Us"
  if (/^(96|1917|3|7|8|9|up|it|us|her|rrr|kgf|v|m|x|w|pi|ok|no)$/i.test(title)) {
    return true;
  }
  const words = title.split(/\s+/).filter(Boolean);
  if (words.length === 0 || words.length > 8) return false;
  if (title.length < 2) return false;
  // Reject pure numbers except known short titles above
  if (/^\d+$/.test(title)) return false;
  // Reject casual chat filler words & bare pronouns (prevents "Bro" / "check" from matching unrelated films)
  if (/^(bro|dude|hey|hi|hello|yo|check|look|see|this|that|here|there|link|click|send|sent|share|shared|watch|please|pls|omg|wow|thanks|thank\s+you|nice|cool|good|great|epic|insane|crazy|fire|goat|literally|actually|just|also|and|or|but|with|from|for|you|your|have|been|will|would|could|should|must|need|like|love|hate|best|top|all|any|some|new|old|one|two|part|check\s+this|watch\s+this|see\s+this)$/i.test(title)) {
    return false;
  }
  // Reject sentence fragments packed with recommendation prose
  if (/\b(?:one of the|at least once|you have to|you need to|have you seen|i just watched|my favorite|what a|this is a|best\s+ending|watch\s+it|plot\s+twist|cannot\s+believe|goosebumps)\b/i.test(title)) {
    return false;
  }
  return true;
}

function resolveAbbreviation(text: string): { title: string; year?: number; language?: string; mediaType?: MediaType } | null {
  const key = text.trim().toLowerCase().replace(/[.]/g, "");
  if (TITLE_ABBREVIATIONS[key]) return TITLE_ABBREVIATIONS[key];
  return null;
}

function splitCamelCaseHashtag(tag: string): string {
  return tag
    .replace(/^#/, "")
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/([A-Za-z])(\d)/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

function extractDescriptorKeywords(text: string): string[] {
  const lower = text.toLowerCase();
  const found: string[] = [];
  const seen = new Set<string>();
  for (const motif of KNOWN_DESCRIPTOR_MOTIFS) {
    if (lower.includes(motif) && !seen.has(motif)) {
      seen.add(motif);
      found.push(motif);
    }
  }
  // Supplement with informative content words
  const tokens = lower.match(/[\p{L}\p{N}]{4,}/gu) || [];
  for (const tok of tokens) {
    if (DESCRIPTOR_STOPWORDS.has(tok) || seen.has(tok)) continue;
    if (/^\d+$/.test(tok)) continue;
    seen.add(tok);
    found.push(tok);
    if (found.length >= 10) break;
  }
  return found.slice(0, 10);
}

/**
 * Analyzes raw shared title, text, and optional platform metadata to extract
 * movie/TV title candidates, multi-movie lists, abbreviations, language/year/type/person
 * signals, and descriptive clues while filtering out creator usernames, BGM credits,
 * CTAs, and generic hashtags.
 */
export function analyzeSharedText(input: {
  title?: string;
  text?: string;
  metadataTitle?: string;
  metadataText?: string;
  slugTitle?: string;
  slugYear?: number;
  creatorNames?: string[];
}): TextAnalysisResult {
  const creators = new Set<string>();
  for (const c of input.creatorNames || []) {
    if (c && c.trim()) creators.add(c.trim());
  }

  const combinedRawParts = [
    input.metadataTitle || "",
    input.metadataText || "",
    input.title || "",
    input.text || "",
  ].filter(Boolean);
  const rawCombined = stripWhatsAppAndChatPrefixes(
    stripEmojisAndFormatting(combinedRawParts.join("\n"))
  );

  // Extract and ignore @handles (never confuse creator usernames with film titles)
  const ignoredHandles: string[] = [];
  const handleMatches = rawCombined.match(/@[\w.]{2,40}/g) || [];
  for (const h of handleMatches) {
    const clean = h.slice(1).trim();
    if (clean) {
      creators.add(clean);
      if (!ignoredHandles.includes(h)) ignoredHandles.push(h);
    }
  }

  // Extract hashtags and separate generic noise from potentially meaningful proper-noun tags
  const ignoredHashtags: string[] = [];
  const specificHashtagClues: string[] = [];
  const hashtagMatches = rawCombined.match(/#[\p{L}\p{N}_]{2,40}/gu) || [];
  for (const tag of hashtagMatches) {
    const flat = tag.slice(1).toLowerCase().replace(/_/g, "");
    if (GENERIC_HASHTAGS.has(flat) || /^(top|best|day|part|ep|season)\d+$/i.test(flat)) {
      if (!ignoredHashtags.includes(tag)) ignoredHashtags.push(tag);
    } else if (tag.length >= 4 && !/^\d+$/.test(flat)) {
      // Avoid creator hashtag matching
      const expanded = splitCamelCaseHashtag(tag);
      if (!isCreatorName(expanded, creators)) {
        specificHashtagClues.push(expanded);
      } else {
        ignoredHashtags.push(tag);
      }
    }
  }

  // Global context signals
  const cleanedText = rawCombined
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/@[\w.]+/g, " ")
    .replace(/#[\p{L}\p{N}_]+/gu, " ")
    .replace(/[ \t]{2,}/g, " ")
    .trim();

  const globalLanguage = extractLanguageFromText(rawCombined);
  const globalYear = extractYearFromSnippet(cleanedText) ?? input.slugYear;
  const mediaTypeHint: MediaType | undefined = TV_HINT_REGEX.test(rawCombined) ? "tv" : undefined;
  const epMatch = rawCombined.match(EPISODE_HINT_REGEX);
  const episodeHint = epMatch ? epMatch[1].trim() : undefined;
  const peopleHints = extractPeopleHints(cleanedText, creators);
  const descriptorKeywords = extractDescriptorKeywords(cleanedText);

  const queries: ExtractedTitleQuery[] = [];
  const seenQueryKeys = new Set<string>();

  const pushQuery = (entry: ExtractedTitleQuery, inheritGlobal = true) => {
    const normalized = normalizeForCompare(entry.query);
    if (!normalized || seenQueryKeys.has(normalized)) return;
    if (isCreatorName(entry.query, creators)) return;
    if (queries.length >= MAX_QUERIES) return;
    seenQueryKeys.add(normalized);
    queries.push({
      ...entry,
      language: inheritGlobal ? (entry.language ?? globalLanguage) : entry.language,
      mediaTypeHint: entry.mediaTypeHint ?? mediaTypeHint,
      peopleHints: entry.peopleHints?.length ? entry.peopleHints : peopleHints,
    });
  };

  // 1. Direct URL slug clue (high precision for Letterboxd / TMDB / Reddit)
  if (input.slugTitle && input.slugTitle.trim().length >= 2) {
    const slugClean = cleanCandidateTitle(input.slugTitle);
    const abbr = resolveAbbreviation(slugClean);
    pushQuery({
      raw: input.slugTitle,
      query: abbr?.title || slugClean || input.slugTitle.trim(),
      year: abbr?.year ?? input.slugYear ?? globalYear,
      language: abbr?.language ?? globalLanguage,
      mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
      fromSlug: true,
    });
  }

  // 2. Multi-title list extraction (numbered, bulleted, newline list)
  const lines = rawCombined
    .split(/\n+/)
    .map((l) => l.replace(/https?:\/\/\S+/gi, "").trim())
    .filter((l) => l.length > 0 && !JUNK_LINE_PATTERNS.some((p) => p.test(l)));

  const listCandidates: ExtractedTitleQuery[] = [];
  const numberedLineCount = lines.filter((l) => /^\d{1,2}\s*[.)\-–—:]\s*\S/.test(l)).length;
  const bulletLineCount = lines.filter((l) => /^[•\-*]\s+\S/.test(l)).length;

  if (numberedLineCount >= 2 || bulletLineCount >= 2) {
    for (const line of lines) {
      const isListRow =
        /^\d{1,2}\s*[.)\-–—:]\s*\S/.test(line) || /^[•\-*]\s+\S/.test(line);
      if (!isListRow) continue;
      // Split inline commentary after dash/colon/pipe: "1. Maharaja (2024) - Insane twist"
      const body = line.replace(/^(?:\d{1,2}\s*[.)\-–—:]|[•\-*])\s*/, "").trim();
      const headSegment = body.split(/\s+(?:—|–|-|\||by\s+|dir\.?\s+|starring\s+)/i)[0].split(":")[0].trim();
      const lineYear = extractYearFromSnippet(body);
      const lineLang = extractLanguageFromText(body);
      const cleanedHead = cleanCandidateTitle(headSegment);
      const abbr = resolveAbbreviation(cleanedHead);
      const candidateTitle = abbr?.title || cleanedHead;
      if (isReasonableTitleCandidate(candidateTitle, creators)) {
        listCandidates.push({
          raw: body,
          query: candidateTitle,
          year: abbr?.year ?? lineYear,
          language: abbr?.language ?? lineLang,
          mediaTypeHint: abbr?.mediaType ?? (TV_HINT_REGEX.test(body) ? "tv" : mediaTypeHint),
        });
      }
    }
  }

  // Handle comma/semicolon lists after list headers ("Must watch: Maharaja, Drishyam, Vikram")
  if (listCandidates.length < 2) {
    const colonListMatch = cleanedText.match(
      /(?:must\s*watch|recommendations?|recommended|movies?\s+to\s+watch|films?\s+to\s+watch|shows?\s+to\s+watch|watch\s*list|top\s*\d+[^:\n]*|favorite\s+(?:movies|films))\s*[:\-–—]\s*([^\n]{4,240})/i
    );
    if (colonListMatch?.[1]) {
      const parts = colonListMatch[1].split(/[,;•|\/]+/).map((p) => p.trim()).filter(Boolean);
      if (parts.length >= 2) {
        for (const p of parts) {
          const py = extractYearFromSnippet(p);
          const pl = extractLanguageFromText(p);
          const pc = cleanCandidateTitle(p);
          const abbr = resolveAbbreviation(pc);
          const cand = abbr?.title || pc;
          if (isReasonableTitleCandidate(cand, creators)) {
            listCandidates.push({
              raw: p,
              query: cand,
              year: abbr?.year ?? py,
              language: abbr?.language ?? pl ?? globalLanguage,
              mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
            });
          }
        }
      }
    }
  }

  // Plain newline list of short title-like lines (e.g. WhatsApp message with 3-10 titles)
  if (!input.metadataTitle && listCandidates.length < 2 && lines.length >= 2 && lines.length <= 15) {
    const shortLines = lines
      .map((l) => ({
        raw: l,
        clean: cleanCandidateTitle(l.split(/\s+[—–-]\s+/)[0]),
        year: extractYearFromSnippet(l),
        lang: extractLanguageFromText(l),
      }))
      .filter((x) => isReasonableTitleCandidate(x.clean, creators) && x.clean.split(/\s+/).length <= 5);
    if (shortLines.length >= 2 && shortLines.length >= Math.floor(lines.length * 0.6)) {
      for (const s of shortLines) {
        const abbr = resolveAbbreviation(s.clean);
        listCandidates.push({
          raw: s.raw,
          query: abbr?.title || s.clean,
          year: abbr?.year ?? s.year,
          language: abbr?.language ?? s.lang ?? globalLanguage,
          mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
        });
      }
    }
  }

  const isMultiTitle = listCandidates.length >= 2;
  if (isMultiTitle) {
    for (const item of listCandidates) {
      pushQuery(item, false);
    }
  }

  // 3. Explicit quoted titles ("Memento", '96', “Super Deluxe”)
  const quotedRegex = /["“«]([^"”»\n]{1,65})["”»]|'([^'\n]{2,50})'/g;
  let qm: RegExpExecArray | null;
  while ((qm = quotedRegex.exec(cleanedText)) !== null) {
    const rawQuoted = (qm[1] || qm[2] || "").trim();
    const cleanedQuoted = cleanCandidateTitle(rawQuoted);
    const abbr = resolveAbbreviation(cleanedQuoted);
    const cand = abbr?.title || cleanedQuoted;
    if (isReasonableTitleCandidate(cand, creators)) {
      pushQuery({
        raw: rawQuoted,
        query: cand,
        year: abbr?.year ?? extractYearFromSnippet(rawQuoted) ?? globalYear,
        language: abbr?.language ?? globalLanguage,
        mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
      });
    }
  }

  // 4. Labeled title lines ("Movie: Interstellar", "Film - Maharaja (2024)", "Watch: Severance")
  const labelPatterns = [
    /(?:today'?s\s+pick|tonight'?s\s+pick|weekend\s+(?:pick|recommendation)|daily\s+pick|pick\s+of\s+the\s+day|movie\s+of\s+the\s+day|film\s+of\s+the\s+day|movie|film|series|show|title|name|recommendation|recommended|watch(?:ing)?|called|named|try)\s*(?:name|title)?\s*[:\-–—]\s*([^\n|•]{1,70})/gi,
    /(?:[Ww]atch|[Rr]ewatch|[Cc]heck\s+[Oo]ut|[Hh]ighly\s+[Rr]ecommend|[Dd]on'?t\s+[Mm]iss|[Jj]ust\s+[Ww]atched|[Jj]ust\s+[Ss]aw)\s+([A-Z0-9][\p{L}\p{N}:'’\-\s]{1,42}?)(?=\s*(?:\(|\[|,|\.|!|\?|—|–|\||starring|directed|dir\.|featuring|feat\.|ft\.|because|before|tonight|today|this\s+weekend|right\s+now|at\s+least|on\s+netflix|on\s+prime|on\s+hotstar|if\s+you|$))/gu,
  ];
  for (const pat of labelPatterns) {
    let lm: RegExpExecArray | null;
    while ((lm = pat.exec(cleanedText)) !== null) {
      if (!lm[1]) continue;
      const rawSeg = lm[1].trim();
      const segClean = cleanCandidateTitle(rawSeg);
      const abbr = resolveAbbreviation(segClean);
      const cand = abbr?.title || segClean;
      if (isReasonableTitleCandidate(cand, creators)) {
        pushQuery({
          raw: rawSeg,
          query: cand,
          year: abbr?.year ?? extractYearFromSnippet(rawSeg) ?? globalYear,
          language: abbr?.language ?? extractLanguageFromText(rawSeg) ?? globalLanguage,
          mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
        });
      }
    }
  }

  // 5. Segmented YouTube / social headline parsing ("Vikram | Review | Lokesh Kanagaraj", "Memento (2000) — Ending Explained")
  if (!isMultiTitle) {
    const headlineSources = [input.metadataTitle, input.title, lines[0]].filter(Boolean) as string[];
    for (const src of headlineSources) {
      const segments = src
        .split(/\s*(?:\||•|—|–|\/\/|:\s+(?=(?:review|explained|official|trailer|teaser|ending|why|how|the\s+best|must|reaction)))\s*|\s+-\s+/i)
        .map((s) => s.trim())
        .filter(Boolean);
      for (const seg of segments) {
        if (JUNK_LINE_PATTERNS.some((p) => p.test(seg))) continue;
        const cleanedSeg = cleanCandidateTitle(seg);
        const abbr = resolveAbbreviation(cleanedSeg);
        const cand = abbr?.title || cleanedSeg;
        if (isReasonableTitleCandidate(cand, creators)) {
          pushQuery({
            raw: seg,
            query: cand,
            year: abbr?.year ?? extractYearFromSnippet(seg) ?? globalYear,
            language: abbr?.language ?? extractLanguageFromText(seg) ?? globalLanguage,
            mediaTypeHint: abbr?.mediaType ?? (TV_HINT_REGEX.test(seg) ? "tv" : mediaTypeHint),
          });
        }
      }
    }
  }

  // 6. Check standalone abbreviations in the full text (e.g. "Just watched EEAAO and wow")
  if (!isMultiTitle) {
    const wordTokens = cleanedText.match(/\b[A-Za-z0-9\-]{2,12}\b/g) || [];
    for (const tok of wordTokens) {
      const abbr = resolveAbbreviation(tok);
      if (abbr) {
        pushQuery({
          raw: tok,
          query: abbr.title,
          year: abbr.year ?? globalYear,
          language: abbr.language ?? globalLanguage,
          mediaTypeHint: abbr.mediaType ?? mediaTypeHint,
        });
      }
    }
  }

  // 7. Short plain text fallback (e.g. user shared just "Drishyam" or "மகாராஜா" or "96")
  if (queries.length === 0 && cleanedText.length >= 1 && cleanedText.length <= 90) {
    const fallbackClean = cleanCandidateTitle(cleanedText);
    const abbr = resolveAbbreviation(fallbackClean);
    const cand = abbr?.title || fallbackClean;
    if (isReasonableTitleCandidate(cand, creators)) {
      pushQuery({
        raw: cleanedText,
        query: cand,
        year: abbr?.year ?? globalYear,
        language: abbr?.language ?? globalLanguage,
        mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
      });
    }
  }

  // 8. Non-generic specific hashtags ONLY if no stronger title candidate was extracted
  if (queries.length === 0 && specificHashtagClues.length > 0) {
    for (const h of specificHashtagClues.slice(0, 3)) {
      const cleanedTag = cleanCandidateTitle(h);
      const abbr = resolveAbbreviation(cleanedTag);
      const cand = abbr?.title || cleanedTag;
      if (isReasonableTitleCandidate(cand, creators)) {
        pushQuery({
          raw: `#${h}`,
          query: cand,
          year: abbr?.year ?? globalYear,
          language: abbr?.language ?? globalLanguage,
          mediaTypeHint: abbr?.mediaType ?? mediaTypeHint,
          fromHashtag: true,
        });
      }
    }
  }

  // 9. Descriptor-only fallback (e.g. "One of the best nonlinear psychological thrillers. Watch this movie at least once.")
  if (queries.length === 0 && (descriptorKeywords.length >= 2 || peopleHints.length > 0)) {
    const summaryQuery = [
      ...descriptorKeywords.slice(0, 5),
      ...peopleHints.slice(0, 2),
    ].join(" ");
    if (summaryQuery.trim().length >= 4) {
      queries.push({
        raw: cleanedText.slice(0, 120),
        query: summaryQuery.trim(),
        year: globalYear,
        language: globalLanguage,
        mediaTypeHint,
        fromDescriptor: true,
        peopleHints,
        keywords: descriptorKeywords,
      });
    }
  }

  return {
    cleanedText,
    queries,
    isMultiTitle: isMultiTitle && queries.length >= 2,
    year: globalYear,
    language: globalLanguage,
    mediaTypeHint,
    episodeHint,
    peopleHints,
    descriptorKeywords,
    ignoredHandles,
    ignoredHashtags,
  };
}
