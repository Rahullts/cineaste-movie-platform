import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import type { Movie } from "@/types";

/**
 * CINEASTE — Shared Hybrid Multilingual Recommendation Engine
 *
 * Used identically on Server (/api/recommendations) and Client (Dashboard,
 * Discover, Movie Details, TV Details) so every surface shares the same
 * transparent, validated, metadata-grounded intelligence.
 */

export const LANGUAGE_LABELS: Record<string, string> = {
  en: "English",
  ta: "Tamil",
  ml: "Malayalam",
  te: "Telugu",
  hi: "Hindi",
  kn: "Kannada",
  bn: "Bengali",
  mr: "Marathi",
  pa: "Punjabi",
  gu: "Gujarati",
  ur: "Urdu",
  as: "Assamese",
  or: "Odia",
  ko: "Korean",
  ja: "Japanese",
  zh: "Chinese",
  cn: "Cantonese",
  es: "Spanish",
  fr: "French",
  de: "German",
  it: "Italian",
  pt: "Portuguese",
  ru: "Russian",
  tr: "Turkish",
  fa: "Persian",
  th: "Thai",
  id: "Indonesian",
  vi: "Vietnamese",
  ar: "Arabic",
  sv: "Swedish",
  da: "Danish",
  no: "Norwegian",
  nl: "Dutch",
  pl: "Polish",
  sr: "Serbian",
  fi: "Finnish",
  hu: "Hungarian",
  cs: "Czech",
  ro: "Romanian",
  el: "Greek",
  he: "Hebrew",
  uk: "Ukrainian",
};

export const INDIAN_LANGUAGE_CODES = [
  "ta",
  "ml",
  "te",
  "hi",
  "kn",
  "bn",
  "mr",
  "pa",
  "gu",
  "ur",
] as const;

export const INDIAN_LANGUAGE_SET = new Set<string>(INDIAN_LANGUAGE_CODES);

export const WORLD_THRILLER_BRIDGES = ["ko", "ja", "es", "fr", "de", "zh"] as const;

const GENRE_ID_TO_NAME = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));
const GENRE_NAME_TO_ID = new Map<string, number>(
  TMDB_GENRES.map((g) => [g.name.toLowerCase(), g.id])
);
GENRE_NAME_TO_ID.set("sci-fi", 878);

export const GENE_LABELS: Record<number, string> = {
  878: "Atmospheric Sci-Fi",
  53: "Slow-Burn Tension",
  9648: "Forensic Mystery",
  80: "Crime & Noir",
  18: "Human Drama",
  35: "Satire & Wit",
  28: "Kinetic Action",
  27: "Psychological Dread",
  10749: "Intimate Romance",
  12: "Grand Adventure",
  14: "Mythic Fantasy",
  16: "Craft Animation",
  36: "Historical Sweep",
  10751: "Family Bonds",
  10752: "War & Honor",
  10765: "Speculative Worlds",
  10759: "Action & Stakes",
};

/**
 * Configurable 8-factor initial scoring weights (sums to 1.00).
 * Missing metadata is neutralized by normalizing across available factors only,
 * so sparse regional or newly released films are NEVER unfairly penalized.
 */
export const DEFAULT_SCORE_WEIGHTS = {
  genreSubgenre: 0.2,
  storyThemes: 0.19,
  filmmaker: 0.14,
  cast: 0.1,
  languageIndustry: 0.06,
  userTaste: 0.12,
  quality: 0.15,
  era: 0.04,
} as const;

export interface KeywordObject {
  id: number;
  name: string;
}

export interface PersonRef {
  id: number;
  name: string;
  job?: string;
  order?: number;
}

export interface CollectionRef {
  id: number;
  name: string;
}

export interface CandidateMarketSignals {
  trendingDay?: boolean;
  trendingWeek?: boolean;
  nowPlaying?: boolean;
  upcoming?: boolean;
  recentOtt?: boolean;
  ottProviders?: string[];
  digitalReleaseDate?: string | null;
  reviewCount?: number | null; // Strictly actual written review count when supplied; never vote_count!
}

export type ReleaseClassification = "upcoming" | "new_release" | "recent" | "catalog";

export interface RecommendationCandidate extends Omit<Movie, "production_countries"> {
  tagline?: string;
  popularity?: number;
  adult?: boolean;
  belongs_to_collection?: CollectionRef | null;
  digital_release_date?: string | null;
  keyword_objects?: KeywordObject[];
  keywords?: string[];
  director_ids?: number[];
  writer_ids?: number[];
  composer_ids?: number[];
  cast_ids?: number[];
  directors_refs?: PersonRef[];
  composer_refs?: PersonRef[];
  cast_refs?: PersonRef[];
  production_countries?: Array<string | { name?: string; iso_3166_1?: string }>;
  _sources?: string[];
  _isDirectRec?: boolean;
  _isSimilar?: boolean;
  _isFranchise?: boolean;
  _directorMatch?: PersonRef;
  _composerMatch?: PersonRef;
  _castMatches?: PersonRef[];
  _market?: CandidateMarketSignals;
}

export interface UserBehaviorSignals {
  preferredLanguages?: string[]; // ISO codes or names
  preferredGenres?: Array<string | number>;
  watchedKeys?: string[];
  watchlistKeys?: string[];
  favoriteKeys?: string[];
  trailerKeys?: string[]; // Trailer plays = additional interest, NOT proof of watching
  searchTerms?: string[]; // Search queries = weak interest signal
  dismissedKeys?: string[];
  detailVisitCounts?: Record<string, number>;
  genreAffinities?: Record<number, number>;
  languageAffinities?: Record<string, number>;
  directorIds?: number[];
  composerIds?: number[];
  actorIds?: number[];
  ratingMap?: Record<string, number>; // compositeKey -> explicit user rating (0..10)
  watchRegion?: string; // ISO-3166-1 country code (defaults to "IN")
}

export interface ScoreBreakdown {
  genreSubgenre: number;
  storyThemes: number;
  filmmaker: number;
  cast: number;
  languageIndustry: number;
  userTaste: number;
  quality: number;
  era: number;
  activeWeight: number;
  finalScore: number; // 0..1 validated weighted score
}

export interface ScoredRecommendation {
  key: string;
  item: Movie;
  score: number; // 0..1 validated relevance score (never fabricated 95%/98%)
  breakdown: ScoreBreakdown;
  reason: string;
  signalTags: string[];
  sharedGenres: string[];
  sharedSubgenres: string[];
  sharedKeywords: string[];
  matchedDirector: string | null;
  matchedComposer: string | null;
  matchedCast: string[];
  languageCode: string;
  languageLabel: string;
  isCrossLanguage: boolean;
  isIndianRegional: boolean;
  sourceBucket: string[];
  // Distinct, honest market & metric taxonomy (never conflates popularity/votes/reviews/viewership)
  marketBadges: string[];
  popularityIndex: number | null;
  reviewCount: number | null;
  digitalReleaseDate: string | null;
  ottProviders: string[];
  releaseClassification: ReleaseClassification;
}

export function normalizeLangCode(raw?: string | null): string {
  const clean = String(raw || "").trim().toLowerCase();
  if (!clean) return "";
  if (LANGUAGE_LABELS[clean]) return clean;
  for (const [code, label] of Object.entries(LANGUAGE_LABELS)) {
    if (label.toLowerCase() === clean) return code;
  }
  return clean.slice(0, 5);
}

export function getLangDisplayLabel(code?: string | null): string {
  const c = normalizeLangCode(code);
  return LANGUAGE_LABELS[c] || (c ? c.toUpperCase() : "World");
}

export function normalizeTitleKey(title?: string | null): string {
  return String(title || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

export function extractYear(
  m?: Partial<Pick<Movie, "release_date" | "first_air_date">> | null
): number {
  const raw = String(m?.release_date || m?.first_air_date || "");
  const match = raw.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : 0;
}

export function resolveGenreIds(
  m?: Partial<Pick<Movie, "genre_ids" | "genres">> | null
): number[] {
  const ids = new Set<number>();
  if (Array.isArray(m?.genre_ids)) {
    for (const g of m.genre_ids) {
      if (typeof g === "number" && Number.isInteger(g)) ids.add(g);
    }
  }
  if (Array.isArray(m?.genres)) {
    for (const g of m.genres as Array<string | { id?: number; name?: string }>) {
      if (typeof g === "object" && g?.id && Number.isInteger(Number(g.id))) {
        ids.add(Number(g.id));
      } else if (typeof g === "string") {
        const mapped = GENRE_NAME_TO_ID.get(g.toLowerCase());
        if (mapped) ids.add(mapped);
      }
    }
  }
  return Array.from(ids);
}

export function resolveGenreNames(
  m?: Partial<Pick<Movie, "genre_ids" | "genres">> | null
): string[] {
  return resolveGenreIds(m)
    .map((id) => GENRE_ID_TO_NAME.get(id) || "")
    .filter(Boolean);
}

export function extractCountryCodes(m?: RecommendationCandidate | null): string[] {
  const out = new Set<string>();
  const raw = m?.production_countries;
  if (Array.isArray(raw)) {
    for (const c of raw) {
      if (typeof c === "string" && c.trim()) out.add(c.trim().toLowerCase());
      else if (c && typeof c === "object") {
        if (c.iso_3166_1) out.add(c.iso_3166_1.toLowerCase());
        else if (c.name) out.add(c.name.toLowerCase());
      }
    }
  }
  const orig = (m as any)?.origin_country;
  if (Array.isArray(orig)) {
    for (const cc of orig) {
      if (typeof cc === "string" && cc.trim()) out.add(cc.trim().toLowerCase());
    }
  }
  return Array.from(out);
}

/**
 * Fine-grained narrative / subgenre classifier built strictly from real genre
 * combinations, TMDB keywords, and synopsis text (zero fabricated metadata).
 */
const SUBGENRE_RULES: Array<{ id: string; label: string; genreAny?: number[]; kwRegex: RegExp }> = [
  {
    id: "investigative-mystery",
    label: "Investigative Mystery",
    genreAny: [9648, 80, 53],
    kwRegex: /\b(detective|investigation|investigator|missing person|murder mystery|whodunit|forensic|serial killer|cold case|disappearance|police procedural|clues|clue|alibi|cover-?up)\b/i,
  },
  {
    id: "psychological-thriller",
    label: "Psychological Thriller",
    genreAny: [53, 9648, 18, 27],
    kwRegex: /\b(psychological|paranoia|memory|amnesia|gaslight|mind|obsession|trauma|delusion|identity|twist|unreliable|conscience|blackmail|guilt|deception)\b/i,
  },
  {
    id: "crime-thriller",
    label: "Crime Thriller",
    genreAny: [80, 53],
    kwRegex: /\b(crime|heist|cartel|smuggling|drug|syndicate|gang|mafia|underworld|kingpin|corrupt|cop|police|undercover|hitman|robbery|extortion)\b/i,
  },
  {
    id: "revenge-vigilante",
    label: "Revenge & Vigilante",
    genreAny: [28, 80, 53, 18],
    kwRegex: /\b(revenge|vengeance|vigilante|retribution|aveng|payback|justice|outlaw|betrayal)\b/i,
  },
  {
    id: "action-thriller",
    label: "Action Thriller",
    genreAny: [28, 53],
    kwRegex: /\b(chase|espionage|spy|agent|assassin|mercenary|rescue|hostage|bomb|terrorist|mission|tactical|special forces|commando|shootout)\b/i,
  },
  {
    id: "survival-expedition",
    label: "Survival & Rescue",
    genreAny: [12, 53, 18],
    kwRegex: /\b(survival|trapped|cave|rescued?|stranded|wilderness|expedition|lost|disaster|flood|mountaineer|escape)\b/i,
  },
  {
    id: "supernatural-folk-horror",
    label: "Supernatural & Folk Horror",
    genreAny: [27, 14, 9648],
    kwRegex: /\b(curse|demon|spirit|folklore|ritual|haunted|ghost|mythology|witch|greed|supernatural|occult|possession|monster|ancient)\b/i,
  },
  {
    id: "sci-fi-mindbender",
    label: "Speculative Sci-Fi",
    genreAny: [878],
    kwRegex: /\b(time travel|dream|simulation|wormhole|parallel|multiverse|space|quantum|memory|ai|artificial intelligence|dystopia|alien|reincarnation)\b/i,
  },
  {
    id: "social-satire",
    label: "Social Satire",
    genreAny: [35, 18, 53],
    kwRegex: /\b(class|inequality|satire|rich|poor|wealth|corruption|system|capitalism|society|scam|con artist|dark comedy)\b/i,
  },
  {
    id: "historical-epic",
    label: "Historical Epic",
    genreAny: [36, 10752, 28, 18],
    kwRegex: /\b(empire|colonial|rebellion|revolution|british|kingdom|war|biography|historical|period|century|independence|freedom fighter)\b/i,
  },
  {
    id: "family-suspense",
    label: "Family Suspense Drama",
    genreAny: [18, 53, 80, 10751],
    kwRegex: /\b(family|father|mother|daughter|son|brother|sister|protect|home|child|kidnap|abduct|secret)\b/i,
  },
  {
    id: "courtroom-legal",
    label: "Legal & Moral Drama",
    genreAny: [18, 80],
    kwRegex: /\b(lawyer|court|trial|judge|verdict|innocent|framed|evidence|testimony|prosecut)\b/i,
  },
];

const STOP_WORDS = new Set([
  "the", "and", "for", "with", "that", "this", "from", "into", "when", "where",
  "after", "before", "about", "their", "them", "they", "have", "has", "been",
  "will", "would", "could", "should", "while", "during", "through", "between",
  "under", "over", "only", "more", "most", "some", "very", "just", "also",
  "film", "movie", "story", "life", "world", "time", "man", "woman", "young",
  "must", "finds", "who", "his", "her", "him", "she", "one", "two", "new",
  "back", "down", "gets", "makes", "takes", "year", "years", "goes", "turns",
]);

export function tokenizeThemeText(text: string): Set<string> {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, " ")
    .split(/\s+/)
    .map((w) => w.replace(/^-+|-+$/g, ""))
    .filter((w) => w.length >= 4 && !STOP_WORDS.has(w));
  return new Set(words);
}

export function extractKeywordNames(m?: RecommendationCandidate | null): string[] {
  const out = new Set<string>();
  if (Array.isArray(m?.keyword_objects)) {
    for (const k of m.keyword_objects) {
      if (k?.name) out.add(k.name.trim().toLowerCase());
    }
  }
  if (Array.isArray(m?.keywords)) {
    for (const k of m.keywords) {
      if (typeof k === "string" && k.trim()) out.add(k.trim().toLowerCase());
    }
  }
  return Array.from(out);
}

export function classifySubgenres(m?: RecommendationCandidate | null): {
  ids: string[];
  labels: string[];
} {
  if (!m) return { ids: [], labels: [] };
  const genres = new Set(resolveGenreIds(m));
  const corpus = `${extractKeywordNames(m).join(" ")} ${m.overview || ""} ${m.tagline || ""}`;
  const ids: string[] = [];
  const labels: string[] = [];
  for (const rule of SUBGENRE_RULES) {
    if (rule.genreAny && !rule.genreAny.some((g) => genres.has(g))) continue;
    if (rule.kwRegex.test(corpus)) {
      ids.push(rule.id);
      labels.push(rule.label);
    }
  }
  return { ids, labels };
}

function jaccard<T>(a: Set<T>, b: Set<T>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let inter = 0;
  a.forEach((v) => {
    if (b.has(v)) inter += 1;
  });
  return inter / (a.size + b.size - inter);
}

/**
 * Filters box-set/anthology compilations (e.g. "The Godfather Trilogy: 1901-1980")
 * that clutter single-film recommendations.
 */
export function isCompilationTitle(title?: string | null): boolean {
  const t = String(title || "").trim();
  if (!t) return false;
  return /\b(trilogy|quadrilogy|anthology|box ?set|complete series|double feature|triple feature|film collection|collector'?s edition|19\d{2}\s*[-–]\s*(19|20)\d{2})\b/i.test(
    t
  );
}

/**
 * Industry-calibrated Bayesian rating reliability (prevents low-vote regional
 * Indian films or new releases from being crushed by Hollywood vote totals).
 */
export function computeBayesianQuality(voteAvg: number, voteCount: number, isRegional: boolean): number {
  if (!voteAvg || voteAvg <= 0) return 0.5; // Missing rating -> neutral
  const prior = isRegional ? 18 : 180;
  const meanC = 6.6;
  const shrunk = (voteCount / (voteCount + prior)) * voteAvg + (prior / (voteCount + prior)) * meanC;
  return Math.max(0, Math.min(1, (shrunk - 4.0) / 5.0));
}

/**
 * Log-scaled audience consensus score calibrated per industry so widely watched
 * classics (e.g. The Dark Knight, Goodfellas, Taxi Driver, The Godfather) and
 * beloved Indian cinema (e.g. Vikram, Kaithi, Ratsasan) compete fairly.
 */
export function computeConsensusScore(voteCount: number, isRegional: boolean): number {
  const vc = Math.max(0, Number(voteCount) || 0);
  const ceiling = isRegional ? 450 : 12000;
  return Math.max(0, Math.min(1, Math.log10(vc + 1) / Math.log10(ceiling + 1)));
}

function isAcclaimedClassic(cand: RecommendationCandidate, isRegional: boolean): boolean {
  const va = Number(cand.vote_average) || 0;
  const vc = Number(cand.vote_count) || 0;
  return isRegional ? vc >= 60 && va >= 7.5 : vc >= 3200 && va >= 7.7;
}

function computeEraScore(
  sourceYear: number,
  candYear: number,
  preferModern = false,
  isClassic = false
): number {
  if (!candYear) return 0.5;
  let score = 0.65;
  if (sourceYear > 0) {
    const diff = Math.abs(sourceYear - candYear);
    if (diff <= 5) score = 1.0;
    else if (diff <= 12) score = 0.82;
    else if (diff <= 22) score = 0.6;
    else if (diff <= 35) score = 0.44;
    else score = 0.28;
  } else if (preferModern) {
    const age = Math.max(0, new Date().getFullYear() - candYear);
    if (age <= 2) score = 1.0;
    else if (age <= 6) score = 0.85;
    else if (age <= 14) score = 0.65;
    else score = 0.45;
  }
  // Protect timeless 1970s/80s/90s masterpieces (e.g. Scorsese, Godfather, classic noir)
  // from being buried purely because of release-year distance.
  return isClassic ? Math.max(score, 0.82) : score;
}

function classifyReleaseStatus(
  releaseDate?: string | null,
  todayIso: string = new Date().toISOString().slice(0, 10)
): ReleaseClassification {
  const rd = String(releaseDate || "").slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(rd)) return "catalog";
  if (rd > todayIso) return "upcoming";
  const diffDays = Math.floor(
    (new Date(`${todayIso}T00:00:00Z`).getTime() - new Date(`${rd}T00:00:00Z`).getTime()) /
      86_400_000
  );
  if (diffDays <= 60) return "new_release";
  if (diffDays <= 365) return "recent";
  return "catalog";
}

function computeUserTasteScore(
  cand: RecommendationCandidate,
  signals?: UserBehaviorSignals | null
): { value: number | null; penalty: number; reasonHint: string | null } {
  if (!signals) return { value: null, penalty: 0, reasonHint: null };

  const prefLangs = new Set((signals.preferredLanguages || []).map(normalizeLangCode).filter(Boolean));
  const prefGenres = new Set<number>();
  for (const g of signals.preferredGenres || []) {
    if (typeof g === "number") prefGenres.add(g);
    else {
      const id = GENRE_NAME_TO_ID.get(String(g).toLowerCase());
      if (id) prefGenres.add(id);
    }
  }
  const hasAffinities =
    Object.keys(signals.genreAffinities || {}).length > 0 ||
    Object.keys(signals.languageAffinities || {}).length > 0;
  const hasVisits = Object.keys(signals.detailVisitCounts || {}).length > 0;
  const hasTrailers = (signals.trailerKeys?.length || 0) > 0;
  const hasSearches = (signals.searchTerms?.length || 0) > 0;
  const hasRatings = Object.keys(signals.ratingMap || {}).length > 0;
  const hasAnySignal =
    prefLangs.size > 0 ||
    prefGenres.size > 0 ||
    hasAffinities ||
    hasVisits ||
    hasTrailers ||
    hasSearches ||
    hasRatings ||
    (signals.directorIds?.length || 0) > 0 ||
    (signals.composerIds?.length || 0) > 0 ||
    (signals.actorIds?.length || 0) > 0;
  if (!hasAnySignal) return { value: null, penalty: 0, reasonHint: null };

  let pts = 0;
  let denom = 0;
  let penalty = 0;
  let reasonHint: string | null = null;

  const candGenres = resolveGenreIds(cand);
  const candLang = normalizeLangCode(cand.original_language);
  const ck = getCompositeKey(cand);

  // Explicit user rating (only when explicitly rated — absence is NEVER treated as dislike)
  const explicitRating = signals.ratingMap?.[ck];
  if (typeof explicitRating === "number" && Number.isFinite(explicitRating) && explicitRating > 0) {
    if (explicitRating >= 8.0) {
      denom += 1.0;
      pts += 1.0;
      reasonHint = "Matches your highest-rated taste";
    } else if (explicitRating >= 6.5) {
      denom += 0.7;
      pts += 0.5;
    } else if (explicitRating < 5.5) {
      penalty += 0.25;
    }
  }

  // Favorite = strong positive interest; Watchlist = intention (not proof of liking)
  if (signals.favoriteKeys?.includes(ck)) {
    denom += 0.9;
    pts += 0.9;
    if (!reasonHint) reasonHint = "In your favourites";
  } else if (signals.watchlistKeys?.includes(ck)) {
    denom += 0.35;
    pts += 0.28;
    if (!reasonHint) reasonHint = "Matches your watchlist interest";
  }

  if (prefGenres.size > 0) {
    denom += 1;
    const hit = candGenres.filter((g) => prefGenres.has(g));
    pts += hit.length > 0 ? Math.min(1, hit.length * 0.65) : 0;
    if (hit.length > 0 && !reasonHint) {
      reasonHint = `Aligns with your ${GENRE_ID_TO_NAME.get(hit[0]) || "genre"} preference`;
    }
  }

  if (prefLangs.size > 0 && candLang) {
    denom += 0.9;
    if (prefLangs.has(candLang)) {
      pts += 0.9;
      if (!reasonHint) {
        reasonHint = `Matches your ${getLangDisplayLabel(candLang)} language preference`;
      }
    }
  }

  if (signals.genreAffinities && candGenres.length > 0) {
    const maxG = Math.max(1, ...Object.values(signals.genreAffinities));
    const best = Math.max(0, ...candGenres.map((g) => signals.genreAffinities?.[g] || 0));
    denom += 1;
    pts += Math.max(0, best / maxG);
  }

  if (signals.languageAffinities && candLang) {
    const maxL = Math.max(1, ...Object.values(signals.languageAffinities));
    const lScore = signals.languageAffinities[candLang] || 0;
    denom += 0.7;
    pts += Math.max(0, (lScore / maxL) * 0.7);
  }

  // Trailer interaction = additional curiosity (never proof of watching)
  if (signals.trailerKeys?.includes(ck)) {
    denom += 0.35;
    pts += 0.3;
    if (!reasonHint) reasonHint = "You checked the trailer recently";
  }

  // Repeated detail visits = mild possible interest (1 accidental click ignored!)
  const visits = signals.detailVisitCounts?.[ck] || 0;
  if (visits >= 2) {
    denom += 0.4;
    pts += Math.min(0.4, 0.2 + (visits - 2) * 0.1);
    if (!reasonHint) reasonHint = "You've revisited this title recently";
  }

  // Search terms = weak topical interest signal
  if (signals.searchTerms && signals.searchTerms.length > 0) {
    const corpus = `${cand.title} ${cand.overview || ""} ${extractKeywordNames(cand).join(" ")}`.toLowerCase();
    const matchedTerm = signals.searchTerms.find((t) => {
      const clean = t.trim().toLowerCase();
      return clean.length >= 3 && corpus.includes(clean);
    });
    if (matchedTerm) {
      denom += 0.25;
      pts += 0.2;
      if (!reasonHint) reasonHint = `Related to your recent search`;
    }
  }

  if ((signals.directorIds?.length || 0) > 0 && cand._directorMatch?.id) {
    if (signals.directorIds!.includes(cand._directorMatch.id)) {
      denom += 0.8;
      pts += 0.8;
      reasonHint = `Directed by ${cand._directorMatch.name}, whom you explore`;
    }
  }

  if ((signals.composerIds?.length || 0) > 0 && cand._composerMatch?.id) {
    if (signals.composerIds!.includes(cand._composerMatch.id)) {
      denom += 0.55;
      pts += 0.55;
      if (!reasonHint) reasonHint = `Score by ${cand._composerMatch.name}`;
    }
  }

  return denom > 0
    ? { value: Math.min(1, Math.max(0, pts / denom)), penalty, reasonHint }
    : { value: null, penalty, reasonHint: null };
}

/**
 * Scores a candidate movie/TV item against a source movie (or pure taste profile
 * when source is null) using Cineaste's 8-factor relevance model.
 */
export function scoreCandidate(
  source: RecommendationCandidate | null,
  cand: RecommendationCandidate,
  signals?: UserBehaviorSignals | null,
  weights: typeof DEFAULT_SCORE_WEIGHTS = DEFAULT_SCORE_WEIGHTS
): ScoredRecommendation {
  const srcGenres = new Set(resolveGenreIds(source));
  const candGenres = new Set(resolveGenreIds(cand));
  const srcSub = classifySubgenres(source);
  const candSub = classifySubgenres(cand);
  const srcLang = normalizeLangCode(source?.original_language);
  const candLang = normalizeLangCode(cand.original_language);
  const candIsIndian = INDIAN_LANGUAGE_SET.has(candLang);
  const srcIsIndian = INDIAN_LANGUAGE_SET.has(srcLang);

  // 1. Genre & Subgenre similarity (primary genre weighted higher than secondary)
  let genreSubgenre: number | null = null;
  const sharedGenres: string[] = [];
  const sharedSubgenres: string[] = [];
  if (source && srcGenres.size > 0 && candGenres.size > 0) {
    const srcArr = Array.from(srcGenres);
    const primaryHit = candGenres.has(srcArr[0]) ? 0.35 : 0;
    const secondaryHit = srcArr[1] && candGenres.has(srcArr[1]) ? 0.18 : 0;
    const gJacc = jaccard(srcGenres, candGenres);
    const sJacc = jaccard(new Set(srcSub.ids), new Set(candSub.ids));
    genreSubgenre = Math.min(1, gJacc * 0.45 + primaryHit + secondaryHit + sJacc * 0.4);
    for (const gid of srcArr) {
      if (candGenres.has(gid)) {
        const name = GENRE_ID_TO_NAME.get(gid);
        if (name) sharedGenres.push(name);
      }
    }
    for (let i = 0; i < srcSub.ids.length; i++) {
      if (candSub.ids.includes(srcSub.ids[i])) sharedSubgenres.push(srcSub.labels[i]);
    }
  } else if (!source && candGenres.size > 0) {
    const matched = candGenres;
    matched.forEach((gid) => {
      const name = GENRE_ID_TO_NAME.get(gid);
      if (name) sharedGenres.push(name);
    });
  }

  // 2. Story, themes & keywords similarity (real TMDB keywords + synopsis tokens)
  let storyThemes: number | null = null;
  const sharedKeywords: string[] = [];
  if (source) {
    const srcKwIds = new Set((source.keyword_objects || []).map((k) => k.id));
    const candKwIds = new Set((cand.keyword_objects || []).map((k) => k.id));
    const srcKwNames = new Set(extractKeywordNames(source));
    const candKwNames = new Set(extractKeywordNames(cand));

    let kwScore = 0;
    let kwAvailable = false;
    if (srcKwIds.size > 0 && candKwIds.size > 0) {
      kwAvailable = true;
      const inter = (source.keyword_objects || []).filter((k) => candKwIds.has(k.id));
      inter.slice(0, 4).forEach((k) => sharedKeywords.push(k.name));
      kwScore = Math.min(1, inter.length / Math.max(2, Math.min(srcKwIds.size, 6)));
    } else if (srcKwNames.size > 0 && candKwNames.size > 0) {
      kwAvailable = true;
      srcKwNames.forEach((name) => {
        if (candKwNames.has(name) && sharedKeywords.length < 4) sharedKeywords.push(name);
      });
      kwScore = jaccard(srcKwNames, candKwNames);
    }

    const srcTokens = tokenizeThemeText(`${source.overview || ""} ${source.tagline || ""}`);
    const candTokens = tokenizeThemeText(`${cand.overview || ""} ${cand.tagline || ""}`);
    const synScore = srcTokens.size > 2 && candTokens.size > 2 ? jaccard(srcTokens, candTokens) : 0;

    // TMDB recommendation & similar edges represent real collaborative/co-occurrence theme signal
    const tmdbEdgeBoost = cand._isDirectRec ? 0.34 : cand._isSimilar ? 0.2 : 0;

    if (kwAvailable || srcTokens.size > 2 || tmdbEdgeBoost > 0) {
      storyThemes = Math.min(
        1,
        kwAvailable
          ? kwScore * 0.65 + Math.min(1, synScore * 3.8) * 0.25 + tmdbEdgeBoost
          : Math.min(1, synScore * 4.5) * 0.55 + tmdbEdgeBoost * 1.4
      );
    }
  }

  // 3. Creative role similarity (strictly separates Director, Writer, Music Director/Composer by TMDB ID!)
  let filmmaker: number | null = null;
  let matchedDirector: string | null = null;
  let matchedComposer: string | null = null;
  if (source) {
    const srcDirIds = new Set(source.director_ids || []);
    const srcWriterIds = new Set(source.writer_ids || []);
    const srcCompIds = new Set(source.composer_ids || []);
    const candDirIds = new Set(cand.director_ids || []);
    const candWriterIds = new Set(cand.writer_ids || []);
    const candCompIds = new Set(cand.composer_ids || []);

    if (cand._directorMatch?.id && srcDirIds.has(cand._directorMatch.id)) {
      filmmaker = 1.0;
      matchedDirector = cand._directorMatch.name;
    } else if (srcDirIds.size > 0 && candDirIds.size > 0) {
      for (const did of srcDirIds) {
        if (candDirIds.has(did)) {
          filmmaker = 1.0;
          matchedDirector = source.directors_refs?.find((d) => d.id === did)?.name || null;
          break;
        }
      }
    }

    if (cand._composerMatch?.id && srcCompIds.has(cand._composerMatch.id)) {
      matchedComposer = cand._composerMatch.name;
    } else if (srcCompIds.size > 0 && candCompIds.size > 0) {
      for (const cid of srcCompIds) {
        if (candCompIds.has(cid)) {
          matchedComposer = source.composer_refs?.find((c) => c.id === cid)?.name || null;
          break;
        }
      }
    }

    if (filmmaker === null && srcWriterIds.size > 0 && candWriterIds.size > 0) {
      for (const wid of srcWriterIds) {
        if (candWriterIds.has(wid)) {
          filmmaker = 0.65;
          break;
        }
      }
    }
    if (filmmaker === null && matchedComposer) {
      filmmaker = 0.58;
    } else if (filmmaker !== null && matchedComposer && filmmaker < 1.0) {
      filmmaker = Math.min(1.0, filmmaker + 0.18);
    }
  }

  // 4. Cast similarity (exact TMDB person IDs, capped so 1 actor never dominates!)
  let cast: number | null = null;
  const matchedCast: string[] = [];
  if (source) {
    const srcCastIds = new Set((source.cast_ids || []).slice(0, 10));
    const candCastIds = new Set((cand.cast_ids || []).slice(0, 12));
    if (Array.isArray(cand._castMatches) && cand._castMatches.length > 0) {
      for (const p of cand._castMatches.slice(0, 3)) {
        if (!matchedCast.includes(p.name)) matchedCast.push(p.name);
      }
      cast = Math.min(1, matchedCast.length * 0.45);
    } else if (srcCastIds.size > 0 && candCastIds.size > 0) {
      let hits = 0;
      for (const cid of srcCastIds) {
        if (candCastIds.has(cid)) {
          hits += 1;
          const nm = source.cast_refs?.find((c) => c.id === cid)?.name;
          if (nm && matchedCast.length < 3) matchedCast.push(nm);
        }
      }
      if (hits > 0) cast = Math.min(1, hits * 0.45);
    }
  }

  // 5. Language & industry relevance (supports cross-language Indian & World discovery!)
  let languageIndustry: number | null = null;
  if (source && srcLang && candLang) {
    const srcCountries = new Set(extractCountryCodes(source));
    const candCountries = new Set(extractCountryCodes(cand));
    const sameCountry =
      srcCountries.size > 0 && candCountries.size > 0 && jaccard(srcCountries, candCountries) > 0;
    if (candLang === srcLang) {
      languageIndustry = 1.0;
    } else if (srcIsIndian && candIsIndian) {
      // Tamil <-> Malayalam <-> Telugu <-> Kannada <-> Hindi <-> Bengali <-> Marathi cross-pollination!
      languageIndustry = 0.78;
    } else if (sameCountry) {
      languageIndustry = 0.72;
    } else if (
      (srcIsIndian && (WORLD_THRILLER_BRIDGES as readonly string[]).includes(candLang)) ||
      (candIsIndian && (genreSubgenre ?? 0) >= 0.4)
    ) {
      languageIndustry = 0.56;
    } else if ((genreSubgenre ?? 0) >= 0.45 || (storyThemes ?? 0) >= 0.35) {
      languageIndustry = 0.45;
    } else {
      languageIndustry = 0.25;
    }
  }

  // 6. Optional user taste profile & behavior (null when guest/no history -> re-normalized cleanly!)
  const userEval = computeUserTasteScore(cand, signals);

  // 7. Quality & audience consensus (calibrated separately for regional vs global cinema)
  const rawVa = Number(cand.vote_average) || 0;
  const rawVc = Number(cand.vote_count) || 0;
  const bayesQuality = computeBayesianQuality(rawVa, rawVc, candIsIndian);
  const consensus = computeConsensusScore(rawVc, candIsIndian);
  const quality = bayesQuality * 0.52 + consensus * 0.48;

  // 8. Release-period preference (timeless high-consensus classics never over-penalized)
  const classicFlag = isAcclaimedClassic(cand, candIsIndian);
  const era = computeEraScore(extractYear(source), extractYear(cand), !source, classicFlag);

  // Missing-metadata-neutral weighted sum
  const factors: Array<[number | null, number]> = [
    [genreSubgenre, weights.genreSubgenre],
    [storyThemes, weights.storyThemes],
    [filmmaker, weights.filmmaker],
    [cast, weights.cast],
    [languageIndustry, weights.languageIndustry],
    [userEval.value, weights.userTaste],
    [quality, weights.quality],
    [era, weights.era],
  ];

  let weightedSum = 0;
  let activeWeight = 0;
  for (const [val, w] of factors) {
    if (val === null || Number.isNaN(val)) continue;
    weightedSum += val * w;
    activeWeight += w;
  }

  // Penalize established low-rated fillers (vote_count >= 25 && vote_average < 6.0)
  const fillerPenalty = rawVc >= 25 && rawVa > 0 && rawVa < 6.0 ? 0.16 : 0;

  // Format parity: when source is live-action (no Animation genre 16), softly demote
  // animated direct-to-video entries so live-action peers (e.g. Dark Knight trilogy) lead.
  const sourceIsAnimated = srcGenres.has(16);
  const candIsAnimated = candGenres.has(16);
  const formatPenalty = source && !sourceIsAnimated && candIsAnimated ? 0.22 : 0;

  // Obscure filler penalty: when source is a widely watched film, prevent low-vote
  // obscure/archival titles from outranking acclaimed peers sharing the same genre/themes.
  const srcVc = Number(source?.vote_count) || 0;
  const srcIsMainstream = Boolean(source) && srcVc >= (srcIsIndian ? 80 : 2500);
  const hasSameDirectorOrFranchise = Boolean(matchedDirector || cand._isFranchise);
  let obscurityPenalty = 0;
  if (srcIsMainstream && !hasSameDirectorOrFranchise) {
    if (!candIsIndian && rawVc < 250) obscurityPenalty = 0.22;
    else if (!candIsIndian && rawVc < 700) obscurityPenalty = 0.12;
    else if (candIsIndian && rawVc < 20) obscurityPenalty = 0.12;
  }

  // Franchise / collection / character continuity bonus (only for live-action matched peers
  // or when source itself is animated — avoids lifting weak animated tie-ins above Nolan).
  const franchiseBoost =
    cand._isFranchise && (!source || sourceIsAnimated || !candIsAnimated) ? 0.16 : 0;

  // Extra prestige alignment boost for timeless masterpieces sharing genre/theme DNA
  // (e.g. The Godfather, Goodfellas, Taxi Driver, Casino, Raging Bull, The Dark Knight)
  const classicPeerBoost =
    source &&
    classicFlag &&
    !candIsAnimated &&
    ((genreSubgenre ?? 0) >= 0.32 || (storyThemes ?? 0) >= 0.3)
      ? 0.06
      : 0;

  // Live market & freshness boost strictly in Discover mode (source === null),
  // so trending, newly released theatrical, and verified OTT premieres surface
  // naturally without overwriting movie-to-movie franchise/classic precision.
  const market = cand._market || {};
  const todayIso = new Date().toISOString().slice(0, 10);
  const releaseClassification = market.upcoming
    ? "upcoming"
    : classifyReleaseStatus(cand.release_date || cand.first_air_date, todayIso);
  let marketBoost = 0;
  if (!source) {
    if (market.trendingDay) marketBoost += 0.14;
    else if (market.trendingWeek) marketBoost += 0.1;
    if (market.recentOtt) marketBoost += 0.11;
    else if (market.nowPlaying) marketBoost += 0.08;
    if (releaseClassification === "new_release") marketBoost += 0.06;
  }

  const finalScore =
    activeWeight > 0
      ? Math.min(
          1,
          Math.max(
            0,
            weightedSum / activeWeight +
              franchiseBoost +
              classicPeerBoost +
              marketBoost -
              userEval.penalty -
              fillerPenalty -
              formatPenalty -
              obscurityPenalty
          )
        )
      : 0;
  const candLangLabel = getLangDisplayLabel(candLang);
  const srcLangLabel = getLangDisplayLabel(srcLang);
  const isCrossLanguage = Boolean(source && srcLang && candLang && srcLang !== candLang);

  // Honest market badges built strictly from verified live endpoint flags (never "Most Watched")
  const marketBadges: string[] = [];
  if (market.trendingDay) marketBadges.push("Trending Today");
  else if (market.trendingWeek) marketBadges.push("Trending This Week");
  if (market.upcoming || releaseClassification === "upcoming") marketBadges.push("Upcoming");
  else if (market.recentOtt && market.ottProviders && market.ottProviders.length > 0) {
    marketBadges.push(`Streaming on ${market.ottProviders[0]}`);
  } else if (market.recentOtt) {
    marketBadges.push("Recent Digital Release");
  } else if (market.nowPlaying) {
    marketBadges.push("In Theatres");
  }

  // Truthful explanation built STRICTLY from verified matching evidence
  const signalTags: string[] = [];
  if (cand._isFranchise) signalTags.push("Franchise");
  if (matchedDirector) signalTags.push("Director");
  if (matchedComposer) signalTags.push("Music");
  if (matchedCast.length > 0) signalTags.push("Cast");
  if (sharedKeywords.length > 0 || sharedSubgenres.length > 0) signalTags.push("Themes");
  if (sharedGenres.length > 0) signalTags.push("Genre");
  if (isCrossLanguage) signalTags.push(candLangLabel);
  if (marketBadges.length > 0) signalTags.push(marketBadges[0]);

  let reason = "";
  if (cand._isFranchise && matchedDirector && source) {
    reason = `Same franchise & directed by ${matchedDirector}`;
  } else if (cand._isFranchise && source) {
    reason = `From the same film universe as ${source.title}`;
  } else if (matchedDirector && source) {
    reason = `Also directed by ${matchedDirector}`;
  } else if (matchedComposer && source && !isCrossLanguage) {
    reason = `Music by ${matchedComposer}`;
  } else if (sharedKeywords.length >= 2) {
    reason = `Shares themes: ${sharedKeywords.slice(0, 2).join(" & ")}`;
  } else if (sharedSubgenres.length > 0 && isCrossLanguage && source) {
    reason = `${candLangLabel} ${sharedSubgenres[0].toLowerCase()} matching ${source.title}`;
  } else if (sharedSubgenres.length > 0 && source) {
    reason = `Similar ${sharedSubgenres[0].toLowerCase()} storytelling to ${source.title}`;
  } else if (matchedCast.length > 0 && source) {
    reason = `Features ${matchedCast[0]} from ${source.title}${sharedGenres[0] ? ` · ${sharedGenres[0]}` : ""}`;
  } else if (!source && marketBadges.length > 0) {
    const genreLabel = sharedGenres[0] ? ` · ${candLangLabel} ${sharedGenres[0].toLowerCase()}` : ` · ${candLangLabel}`;
    reason = `${marketBadges[0]}${genreLabel}`;
  } else if (isCrossLanguage && sharedGenres.length > 0 && source) {
    reason = `${candLangLabel} ${sharedGenres[0].toLowerCase()} pick echoing ${srcLangLabel === "English" ? source.title : `${srcLangLabel} cinema`}`;
  } else if (sharedKeywords.length === 1) {
    reason = `Connected by "${sharedKeywords[0]}"${sharedGenres[0] ? ` · ${sharedGenres[0]}` : ""}`;
  } else if (userEval.reasonHint) {
    reason = userEval.reasonHint;
  } else if (cand._isDirectRec && source) {
    reason = `Frequently paired with ${source.title}${sharedGenres[0] ? ` · ${sharedGenres[0]}` : ""}`;
  } else if (sharedGenres.length >= 2 && source) {
    reason = `Matches ${sharedGenres.slice(0, 2).join(" + ")} tone of ${source.title}`;
  } else if (sharedGenres.length === 1) {
    reason = `${candLangLabel} ${sharedGenres[0].toLowerCase()} match`;
  } else {
    reason = `Selected from ${candLangLabel} cinema`;
  }

  // Strip internal candidate helper fields before returning client-safe Movie payload
  const {
    _sources: _s,
    _isDirectRec: _dr,
    _isSimilar: _sm,
    _isFranchise: _fr,
    _directorMatch: _dm,
    _composerMatch: _cmp,
    _castMatches: _cm,
    _market: _mk,
    belongs_to_collection: _btc,
    digital_release_date: rawDigitalDate,
    keyword_objects: _ko,
    director_ids: _di,
    writer_ids: _wi,
    composer_ids: _cpi,
    cast_ids: _ci,
    directors_refs: _drf,
    composer_refs: _cmrf,
    cast_refs: _crf,
    production_countries: rawCountries,
    ...restItem
  } = cand;

  const cleanCountries = Array.isArray(rawCountries)
    ? rawCountries.map((c) =>
        typeof c === "string"
          ? { iso_3166_1: c.slice(0, 2).toUpperCase(), name: c }
          : { iso_3166_1: c.iso_3166_1 || (c.name || "").slice(0, 2).toUpperCase(), name: c.name }
      )
    : undefined;

  const cleanItem: Movie = {
    ...restItem,
    ...(cleanCountries ? { production_countries: cleanCountries } : {}),
  };

  return {
    key: getCompositeKey(cleanItem),
    item: cleanItem,
    score: Math.round(finalScore * 1000) / 1000,
    breakdown: {
      genreSubgenre: genreSubgenre ?? -1,
      storyThemes: storyThemes ?? -1,
      filmmaker: filmmaker ?? -1,
      cast: cast ?? -1,
      languageIndustry: languageIndustry ?? -1,
      userTaste: userEval.value ?? -1,
      quality,
      era,
      activeWeight: Math.round(activeWeight * 100) / 100,
      finalScore: Math.round(finalScore * 1000) / 1000,
    },
    reason,
    signalTags,
    sharedGenres,
    sharedSubgenres,
    sharedKeywords,
    matchedDirector,
    matchedComposer,
    matchedCast,
    languageCode: candLang,
    languageLabel: candLangLabel,
    isCrossLanguage,
    isIndianRegional: candIsIndian,
    sourceBucket: Array.isArray(cand._sources) ? cand._sources : [],
    marketBadges,
    popularityIndex: Number.isFinite(Number(cand.popularity)) && Number(cand.popularity) > 0
      ? Math.round(Number(cand.popularity) * 10) / 10
      : null,
    reviewCount:
      typeof market.reviewCount === "number" && Number.isFinite(market.reviewCount)
        ? market.reviewCount
        : null,
    digitalReleaseDate: market.digitalReleaseDate ?? rawDigitalDate ?? null,
    ottProviders: Array.isArray(market.ottProviders) ? market.ottProviders : [],
    releaseClassification,
  };
}

/**
 * Diversifies and deduplicates scored recommendations:
 * - Excludes owned/source/dismissed titles strictly by (media_type, tmdb_id) and normalized title.
 * - Prevents one director from dominating the entire More Like This shelf.
 */
export function diversifyRecommendations(
  scored: ScoredRecommendation[],
  options: {
    limit: number;
    excludeKeys?: Set<string>;
    excludeTitles?: Set<string>;
    maxPerDirector?: number;
  }
): ScoredRecommendation[] {
  const { limit, excludeKeys = new Set(), excludeTitles = new Set(), maxPerDirector = 2 } = options;
  const sorted = [...scored].sort((a, b) => b.score - a.score);
  const seenKeys = new Set(excludeKeys);
  const seenTitles = new Set(excludeTitles);
  const dirCount = new Map<string, number>();
  const out: ScoredRecommendation[] = [];

  for (const rec of sorted) {
    if (out.length >= limit) break;
    const tKey = normalizeTitleKey(rec.item.title);
    if (seenKeys.has(rec.key) || (tKey && seenTitles.has(tKey))) continue;
    if (rec.matchedDirector) {
      const isFranchisePick = rec.signalTags.includes("Franchise") || rec.sourceBucket.includes("franchise");
      const cap = isFranchisePick ? Math.max(maxPerDirector, 3) : maxPerDirector;
      const c = dirCount.get(rec.matchedDirector) || 0;
      if (c >= cap) continue;
      dirCount.set(rec.matchedDirector, c + 1);
    }
    seenKeys.add(rec.key);
    if (tKey) seenTitles.add(tKey);
    out.push(rec);
  }
  return out;
}

export function isMovieTvCompatible(m: Movie, wantTv: boolean): boolean {
  return isTvSeries(m) === wantTv;
}
