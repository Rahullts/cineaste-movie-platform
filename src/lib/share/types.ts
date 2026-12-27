import type { MediaType, Movie } from "@/types";

export type SharePlatform =
  | "instagram"
  | "youtube"
  | "whatsapp"
  | "telegram"
  | "x"
  | "linkedin"
  | "facebook"
  | "letterboxd"
  | "tmdb"
  | "imdb"
  | "reddit"
  | "tiktok"
  | "link"
  | "text"
  | "unsupported";

export type ShareContentKind =
  | "reel"
  | "short"
  | "video"
  | "post"
  | "message"
  | "movie_page"
  | "tv_page"
  | "link"
  | "text"
  | "media";

export interface SharedMediaMeta {
  name: string;
  type: string;
  size: number;
  kind: "image" | "video" | "other";
}

export interface IncomingSharePayload {
  shareId?: string;
  fingerprint?: string;
  title?: string;
  text?: string;
  url?: string;
  mediaMeta?: SharedMediaMeta[];
  hasPreviewImage?: boolean;
  receivedAt?: string;
  source?: "sw" | "server" | "query" | "manual";
}

export type RecognitionConfidence = "exact" | "high" | "medium" | "none";

export interface SharePipelineStep {
  id:
    | "platform"
    | "url"
    | "text"
    | "titles"
    | "signals"
    | "catalogue"
    | "metadata"
    | "ranking"
    | "complete";
  label: string;
  status: "done" | "skipped" | "warning";
  detail?: string;
}

export interface ExtractedTitleQuery {
  raw: string;
  query: string;
  year?: number;
  language?: string;
  mediaTypeHint?: MediaType;
  fromHashtag?: boolean;
  fromSlug?: boolean;
  fromDescriptor?: boolean;
  peopleHints?: string[];
  keywords?: string[];
}

export interface TextAnalysisResult {
  cleanedText: string;
  queries: ExtractedTitleQuery[];
  isMultiTitle: boolean;
  year?: number;
  language?: string;
  mediaTypeHint?: MediaType;
  episodeHint?: string;
  peopleHints: string[];
  descriptorKeywords: string[];
  ignoredHandles: string[];
  ignoredHashtags: string[];
}

export interface PlatformHandlerResult {
  platform: SharePlatform;
  platformLabel: string;
  contentKind: ShareContentKind;
  normalizedUrl: string | null;
  originalUrl: string | null;
  /** Extracted public title from legitimate metadata endpoints (e.g. YouTube oEmbed) */
  metadataTitle?: string;
  /** Extracted public author/channel name — explicitly excluded from movie title matching */
  creatorName?: string;
  /** Extracted public text body (e.g. public X oEmbed text or stripped caption) */
  metadataText?: string;
  /** Direct TMDB ID when URL points directly to themoviedb.org */
  directTmdbId?: number;
  directMediaType?: MediaType;
  /** Direct IMDb ID when URL points to imdb.com/title/tt... */
  directImdbId?: string;
  /** Clean title derived from public URL slug (e.g. Letterboxd, Reddit, TMDB) */
  slugTitle?: string;
  slugYear?: number;
  /** Nested public URLs discovered inside WhatsApp/Telegram/social message text */
  nestedUrl?: string;
  /** Accessibility status of the external source */
  accessibility: "ok" | "limited" | "private_or_deleted" | "blocked" | "no_url";
  /** Human-readable explanation shown on the recognition screen */
  note: string | null;
  /** Optional thumbnail URL from legitimate oEmbed metadata (not stored locally) */
  previewThumbnailUrl?: string | null;
  /** Warning when source uses unsupported/unsafe scheme or host */
  error?: string;
}

export interface RecognizedCandidate {
  movie: Movie;
  mediaType: MediaType;
  score: number; // 0..100 normalized confidence
  confidence: RecognitionConfidence;
  matchedQuery: string;
  source: "cima_catalogue" | "tmdb_direct" | "tmdb_live" | "tmdb_find" | "tmdb_discover";
  reasons: string[];
  director?: string | null;
  castPreview?: string[];
  originalLanguage?: string | null;
  releaseYear?: string | null;
}

export interface MultiTitleMatchGroup {
  query: string;
  yearHint?: number;
  languageHint?: string;
  mediaTypeHint?: MediaType;
  bestMatch: RecognizedCandidate | null;
  alternatives: RecognizedCandidate[];
  confidence: RecognitionConfidence;
}

export type ShareOutcomeStatus =
  | "matched"
  | "multiple_matches"
  | "ambiguous"
  | "no_match"
  | "inaccessible"
  | "unsupported";

export interface ShareRecognitionResponse {
  status: ShareOutcomeStatus;
  platform: SharePlatform;
  platformLabel: string;
  contentKind: ShareContentKind;
  sourceUrl: string | null;
  accessibility: PlatformHandlerResult["accessibility"];
  platformNote: string | null;
  creatorIgnored: string[];
  preview: {
    title: string;
    text: string;
    url: string | null;
    metadataTitle: string | null;
    episodeHint: string | null;
  };
  extractedQueries: string[];
  signals: {
    year?: number;
    language?: string;
    mediaTypeHint?: MediaType;
    peopleHints: string[];
    descriptorKeywords: string[];
  };
  isMultiTitle: boolean;
  confidence: RecognitionConfidence;
  topMatch: RecognizedCandidate | null;
  candidates: RecognizedCandidate[];
  multiItems: MultiTitleMatchGroup[];
  tvSearchLimited: boolean;
  catalogueMatchesCount: number;
  steps: SharePipelineStep[];
  processedAt: string;
  error?: string;
}

export interface ShareImportRecord {
  id: string;
  tmdb_id: number;
  media_type: MediaType;
  title: string;
  source_url: string | null;
  source_platform: SharePlatform;
  confidence: RecognitionConfidence;
  imported_at: string;
  share_id?: string;
}
