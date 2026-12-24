"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, Check, Heart, Play, Search, X } from "lucide-react";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getCompositeKey, getMediaDetailPath, isTvSeries } from "@/lib/media-identity";
import { isWatchedStatus } from "@/lib/status-utils";
import { tmdbFetch, tmdbMultiSearch } from "@/lib/tmdb-service";
import { LibraryExportBar } from "@/components/library/library-export-bar";
import { ImportSection } from "@/components/activity/import-section";
import type { BatchImportMetadata } from "@/lib/library-provider";
import {
  PosterArt,
  collectionContainsMovie,
  getItemCredit,
  getItemLanguage,
  getItemYear,
  getTvTotals,
} from "./living-archive-shared";
import type { Collection, Movie, TimelineActivity } from "@/types";

/* ──────────────────────────────────────────────────────────────────────────
 * TITLE DOSSIER SLIDE-OVER (LIVE /api/tmdb CAST & TRAILER + REAL SUPABASE)
 * ────────────────────────────────────────────────────────────────────────── */
export function TitleDossierDrawer({
  item,
  collections,
  progressMap,
  onClose,
  onSaveNote,
  onRate,
  onStepEpisode,
  onToggleFavorite,
  onToggleCollection,
  onRemove,
}: {
  item: Movie;
  collections: Collection[];
  progressMap: Record<string, number>;
  onClose: () => void;
  onSaveNote: (note: string) => void;
  onRate: (score: number) => void;
  onStepEpisode: (delta: number) => void;
  onToggleFavorite: () => void;
  onToggleCollection: (col: Collection) => void;
  onRemove: () => void;
}) {
  const [cast, setCast] = React.useState<
    Array<{ id: number; name: string; profile_path?: string | null }>
  >([]);
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [playingTrailer, setPlayingTrailer] = React.useState(false);
  const [noteDraft, setNoteDraft] = React.useState(item.review || "");
  const isTV = isTvSeries(item);
  const tvInfo = isTV ? getTvTotals(item, progressMap) : null;
  const ext = getVerifiedExternalRatings(item);

  React.useEffect(() => {
    setNoteDraft(item.review || "");
  }, [item.review, item.id, item.tmdb_id]);

  // Fetch credits & trailer via server-side /api/tmdb proxy (never expose keys)
  React.useEffect(() => {
    let cancelled = false;
    setCast([]);
    setTrailerKey(null);
    setPlayingTrailer(false);

    const id = Number(item.tmdb_id || item.id);
    if (!id) return;

    fetch("/api/tmdb", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: isTV ? "tv_details" : "details", id }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const rawCast = Array.isArray(data?.cast)
          ? data.cast
          : Array.isArray(data?.credits?.cast)
            ? data.credits.cast
            : [];
        setCast(rawCast.slice(0, 8));
        if (typeof data?.trailer_key === "string" && data.trailer_key) {
          setTrailerKey(data.trailer_key);
        } else {
          const vids = Array.isArray(data?.videos)
            ? data.videos
            : Array.isArray(data?.videos?.results)
              ? data.videos.results
              : [];
          const tr = vids.find(
            (v: { site?: string; type?: string; key?: string }) =>
              v?.site === "YouTube" &&
              v?.key &&
              (v?.type === "Trailer" || v?.type === "Teaser")
          );
          if (tr?.key) setTrailerKey(tr.key);
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [item.tmdb_id, item.id, isTV]);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg h-full overflow-y-auto no-scrollbar bg-[#0A0B0F]"
        style={{ boxShadow: "-24px 0 80px rgba(0,0,0,0.92)" }}
      >
        <div className="relative aspect-video w-full bg-[#040507] overflow-hidden">
          {playingTrailer && trailerKey ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
              title="Official Trailer"
              allow="autoplay; encrypted-media"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : (
            <>
              <PosterArt item={item} aspect="backdrop" className="h-full w-full" />
              <div
                className="absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(4,5,7,0.15) 0%, #0A0B0F 100%)",
                }}
              />
            </>
          )}
          <button
            type="button"
            aria-label="Close Details"
            onClick={onClose}
            className="absolute right-4 top-4 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-[#040507]/85 text-[#F4F0E8] hover:bg-[#12141C] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="px-6 sm:px-8 pb-10 -mt-10 relative z-10 space-y-6">
          <div>
            <div className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-[#D8BE94] tabular-nums">
              {isTV ? "TV SERIES" : "FEATURE FILM"} · {getItemYear(item)} ·{" "}
              {getItemLanguage(item)}
              {ext.imdb ? ` · IMDB ${ext.imdb.formatted}` : ""}
              {ext.letterboxd ? ` · LB ${ext.letterboxd.formatted}` : ""}
            </div>
            <h2 className="font-heading mt-2 text-3xl font-bold text-[#F4F0E8] tracking-tight">
              {item.title}
            </h2>
            <p className="mt-1 font-sans text-sm text-[#D8BE94]">
              {isTV
                ? `Created by ${getItemCredit(item)}`
                : `Directed by ${getItemCredit(item)}`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {trailerKey && (
              <button
                type="button"
                onClick={() => setPlayingTrailer((v) => !v)}
                className="inline-flex items-center gap-2 rounded-full bg-[#1B1E29] px-4 py-2 font-sans text-xs font-medium text-[#D8BE94] hover:bg-[#D8BE94] hover:text-[#040507] transition-colors cursor-pointer"
              >
                <Play className="h-3.5 w-3.5 fill-current" />
                <span>{playingTrailer ? "Close Trailer" : "Play Official Trailer"}</span>
              </button>
            )}
            <Link
              href={getMediaDetailPath(item)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#12141C] px-4 py-2 font-sans text-xs font-medium text-[#F4F0E8] hover:bg-[#1B1E29] transition-colors"
            >
              <span>Full Page</span>
              <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {item.overview && (
            <p className="font-sans text-sm leading-relaxed text-[#D0CBC0]">{item.overview}</p>
          )}

          {cast.length > 0 && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8B82]">
                PRINCIPAL CAST
              </div>
              <div className="flex gap-3 overflow-x-auto no-scrollbar pb-1">
                {cast.map((c) => (
                  <Link
                    key={c.id}
                    href={`/person/${c.id}`}
                    className="w-16 shrink-0 text-center group"
                  >
                    <div className="mx-auto h-12 w-12 rounded-full overflow-hidden bg-[#12141C]">
                      {c.profile_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`https://image.tmdb.org/t/p/w185${c.profile_path}`}
                          alt={c.name}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="mt-1.5 font-sans text-[10.5px] text-[#F4F0E8] group-hover:text-[#D8BE94] truncate">
                      {c.name}
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Editable Personal Note */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label
                htmlFor="dossier-personal-note"
                className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8B82]"
              >
                PERSONAL NOTE
              </label>
              <button
                type="button"
                onClick={() => onSaveNote(noteDraft)}
                className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#D8BE94] hover:text-[#F4F0E8] cursor-pointer"
              >
                Save Note
              </button>
            </div>
            <textarea
              id="dossier-personal-note"
              rows={3}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={() => onSaveNote(noteDraft)}
              placeholder="Write a personal reflection or screening note..."
              className="w-full rounded-2xl bg-[#12141C] p-3.5 font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:bg-[#1B1E29] focus:outline-none resize-none"
            />
          </div>

          {/* 1–10 Personal Rating */}
          <div className="space-y-2">
            <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8B82] tabular-nums">
              <span>PERSONAL RATING</span>
              <span className="text-[#D8BE94]">
                {typeof item.rating === "number" && item.rating > 0
                  ? `${item.rating} / 10`
                  : "UNRATED"}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1 rounded-2xl bg-[#12141C] p-2">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => onRate(n)}
                  className={`h-8 flex-1 rounded-xl font-mono text-xs transition-colors cursor-pointer tabular-nums ${
                    Math.round(Number(item.rating || 0)) === n
                      ? "bg-[#D8BE94] text-[#040507] font-semibold"
                      : "text-[#8E8B82] hover:bg-[#1B1E29] hover:text-[#F4F0E8]"
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {/* TV Episode Progress */}
          {isTV && tvInfo && (
            <div className="rounded-2xl bg-[#12141C] p-4 space-y-3">
              <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                <span className="text-[#D8BE94]">EPISODE PROGRESS</span>
                <span className="text-[#F4F0E8]">
                  {tvInfo.watched} / {tvInfo.total} EPS
                </span>
              </div>
              <div className="h-[3px] w-full rounded-full bg-[#040507] overflow-hidden">
                <div
                  className="h-full bg-[#D8BE94] transition-all duration-300"
                  style={{ width: `${tvInfo.pct}%` }}
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => onStepEpisode(-1)}
                  className="rounded-full bg-[#0A0B0F] px-3.5 py-1.5 font-mono text-xs text-[#8E8B82] hover:text-[#F4F0E8] cursor-pointer"
                >
                  -1 Ep
                </button>
                <button
                  type="button"
                  onClick={() => onStepEpisode(1)}
                  className="rounded-full bg-[#F4F0E8] px-4 py-1.5 font-mono text-xs font-semibold text-[#040507] cursor-pointer"
                >
                  +1 Ep Watched
                </button>
              </div>
            </div>
          )}

          {/* Collections Assignment */}
          {collections.length > 0 && (
            <div className="space-y-2.5">
              <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#8E8B82]">
                COLLECTIONS
              </div>
              <div className="flex flex-wrap gap-2">
                {collections.map((col) => {
                  const active = collectionContainsMovie(col, item);
                  return (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => onToggleCollection(col)}
                      className={`rounded-full px-3.5 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer ${
                        active
                          ? "bg-[#D8BE94] text-[#040507] font-semibold"
                          : "bg-[#12141C] text-[#8E8B82] hover:text-[#F4F0E8]"
                      }`}
                    >
                      {col.title}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onToggleFavorite}
              className={`inline-flex items-center gap-1.5 rounded-full px-5 py-2.5 font-sans text-xs font-semibold cursor-pointer ${
                item.is_favorite
                  ? "bg-[#D8BE94] text-[#040507]"
                  : "bg-[#12141C] text-[#F4F0E8]"
              }`}
            >
              <Heart className={`h-3.5 w-3.5 ${item.is_favorite ? "fill-current" : ""}`} />
              <span>{item.is_favorite ? "Favorited" : "Favorite"}</span>
            </button>
            <button
              type="button"
              onClick={onRemove}
              className="rounded-full bg-[#12141C] px-4 py-2.5 font-sans text-xs font-medium text-[#8E8B82] hover:text-[#F4F0E8] cursor-pointer"
            >
              Remove from Library
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * ⌘K INSTANT LIBRARY SEARCH
 * ────────────────────────────────────────────────────────────────────────── */
export function QuickLibrarySearchModal({
  catalog,
  onClose,
  onSelect,
}: {
  catalog: Movie[];
  onClose: () => void;
  onSelect: (item: Movie) => void;
}) {
  const [query, setQuery] = React.useState("");

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return catalog.slice(0, 8);
    return catalog
      .filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          getItemLanguage(c).toLowerCase().includes(q) ||
          getItemCredit(c).toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [catalog, query]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/75 pt-20 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[26px] bg-[#0A0B0F] p-5 space-y-4"
        style={{ boxShadow: "0 36px 96px rgba(0,0,0,0.95)" }}
      >
        <div className="flex items-center gap-3 rounded-2xl bg-[#12141C] px-4 py-3">
          <Search className="h-4 w-4 text-[#D8BE94]" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search movies, series, directors in My Library..."
            className="flex-1 bg-transparent font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="text-[#8E8B82] hover:text-[#F4F0E8] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto no-scrollbar space-y-1.5">
          {results.length === 0 ? (
            <div className="py-10 text-center font-sans text-xs text-[#8E8B82]">
              No matching titles in My Library.
            </div>
          ) : (
            results.map((item) => (
              <button
                key={getCompositeKey(item)}
                type="button"
                onClick={() => onSelect(item)}
                className="w-full flex items-center gap-3.5 rounded-2xl p-2.5 text-left hover:bg-[#12141C] transition-colors cursor-pointer"
              >
                <div className="w-9 shrink-0 rounded-lg overflow-hidden bg-[#12141C]">
                  <PosterArt item={item} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="font-heading text-sm font-semibold text-[#F4F0E8] truncate">
                    {item.title}
                  </div>
                  <div className="font-mono text-[10.5px] text-[#8E8B82] tabular-nums">
                    {isTvSeries(item) ? "TV" : "FILM"} · {getItemYear(item)} ·{" "}
                    {getItemLanguage(item)}
                  </div>
                </div>
                <span className="font-mono text-[10px] uppercase text-[#D8BE94]">
                  {isWatchedStatus(item.status) ? "WATCHED" : "WATCHLIST"}
                </span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * + ADD TITLE MODAL (LIVE /api/tmdb MULTI-SEARCH + CUSTOM ENTRY)
 * ────────────────────────────────────────────────────────────────────────── */
export function LiveAddTitleModal({
  onClose,
  onAdd,
}: {
  onClose: () => void;
  onAdd: (movie: Movie, status: "want" | "watched") => void;
}) {
  const [tab, setTab] = React.useState<"tmdb" | "custom">("tmdb");
  const [query, setQuery] = React.useState("");
  const [status, setStatus] = React.useState<"want" | "watched">("want");
  const [results, setResults] = React.useState<Movie[]>([]);
  const [loading, setLoading] = React.useState(false);

  const [customTitle, setCustomTitle] = React.useState("");
  const [customType, setCustomType] = React.useState<"movie" | "tv">("movie");
  const [customNote, setCustomNote] = React.useState("");

  React.useEffect(() => {
    if (tab !== "tmdb") return;
    const clean = query.trim();
    if (!clean) {
      setResults([]);
      return;
    }
    const timer = window.setTimeout(async () => {
      setLoading(true);
      try {
        const multi = await tmdbMultiSearch(clean, 1);
        const items =
          multi.results && multi.results.length > 0
            ? multi.results
            : (await tmdbFetch({ action: "search", query: clean, page: 1 })).results || [];
        setResults(items.slice(0, 6));
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 280);
    return () => window.clearTimeout(timer);
  }, [query, tab]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg rounded-[26px] bg-[#0A0B0F] p-6 space-y-5"
        style={{ boxShadow: "0 36px 96px rgba(0,0,0,0.95)" }}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-bold text-[#F4F0E8]">Add to My Library</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8E8B82] hover:text-[#F4F0E8] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-full bg-[#12141C] p-1">
            {(
              [
                { id: "tmdb", label: "Live TMDB Search" },
                { id: "custom", label: "Custom Entry" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-full px-3.5 py-1.5 font-sans text-xs font-medium cursor-pointer ${
                  tab === t.id
                    ? "bg-[#F4F0E8] text-[#040507] font-semibold"
                    : "text-[#8E8B82]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-full bg-[#12141C] p-1">
            {(
              [
                { id: "want", label: "Watchlist" },
                { id: "watched", label: "Watched" },
              ] as const
            ).map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => setStatus(s.id)}
                className={`rounded-full px-3 py-1.5 font-sans text-xs font-medium cursor-pointer ${
                  status === s.id ? "bg-[#1B1E29] text-[#D8BE94]" : "text-[#8E8B82]"
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {tab === "tmdb" ? (
          <div className="space-y-3">
            <div className="flex items-center gap-3 rounded-2xl bg-[#12141C] px-4 py-3">
              <Search className="h-4 w-4 text-[#D8BE94]" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search any movie or TV series..."
                className="flex-1 bg-transparent font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:outline-none"
              />
            </div>

            <div className="max-h-72 overflow-y-auto no-scrollbar space-y-2">
              {loading && (
                <div className="py-8 text-center font-mono text-xs text-[#8E8B82]">
                  Searching catalog…
                </div>
              )}
              {!loading && query.trim() && results.length === 0 && (
                <div className="py-8 text-center font-sans text-xs text-[#8E8B82]">
                  No matching titles found.
                </div>
              )}
              {results.map((r) => (
                <div
                  key={getCompositeKey(r)}
                  className="flex items-center gap-3 rounded-2xl bg-[#12141C] p-2.5"
                >
                  <div className="w-10 aspect-[2/3] shrink-0 rounded-lg overflow-hidden bg-[#0A0B0F]">
                    <PosterArt item={r} />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-heading text-xs font-semibold text-[#F4F0E8] truncate">
                      {r.title}
                    </div>
                    <div className="font-mono text-[10px] text-[#8E8B82] tabular-nums">
                      {isTvSeries(r) ? "TV" : "FILM"} · {getItemYear(r)} ·{" "}
                      {getItemLanguage(r)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onAdd(r, status);
                      onClose();
                    }}
                    className="shrink-0 rounded-full bg-[#F4F0E8] px-3.5 py-1.5 font-sans text-[11px] font-semibold text-[#040507] cursor-pointer"
                  >
                    + Add
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customTitle.trim()) return;
              const now = new Date().toISOString();
              const customId = Math.floor(850000 + Math.random() * 100000);
              onAdd(
                {
                  id: customId,
                  tmdb_id: customId,
                  media_type: customType,
                  title: customTitle.trim(),
                  overview: customNote.trim() || "Added to My Library.",
                  review: customNote.trim() || undefined,
                  release_date: customType === "movie" ? "2026-01-01" : undefined,
                  first_air_date: customType === "tv" ? "2026-01-01" : undefined,
                  original_language: "en",
                  status,
                  created_date: now,
                },
                status
              );
              onClose();
            }}
            className="space-y-3.5"
          >
            <div className="flex gap-2">
              <input
                type="text"
                required
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
                placeholder="Title name..."
                className="flex-1 rounded-2xl bg-[#12141C] px-4 py-3 font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:outline-none"
              />
              <select
                value={customType}
                onChange={(e) => setCustomType(e.target.value as "movie" | "tv")}
                className="rounded-2xl bg-[#12141C] px-4 py-3 font-mono text-xs text-[#F4F0E8] focus:outline-none"
              >
                <option value="movie">FILM</option>
                <option value="tv">SERIES</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              placeholder="Personal note..."
              className="w-full rounded-2xl bg-[#12141C] p-3.5 font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:outline-none resize-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-full bg-[#12141C] px-4 py-2 font-sans text-xs text-[#8E8B82] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-full bg-[#F4F0E8] px-5 py-2 font-sans text-xs font-semibold text-[#040507] cursor-pointer"
              >
                Add Title
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * + NEW COLLECTION MODAL (REAL SUPABASE createCollection)
 * ────────────────────────────────────────────────────────────────────────── */
export function NewCollectionModal({
  catalog,
  onClose,
  onCreate,
}: {
  catalog: Movie[];
  onClose: () => void;
  onCreate: (title: string, description: string, selectedMovies: Movie[]) => void;
}) {
  const [title, setTitle] = React.useState("");
  const [note, setNote] = React.useState("");
  const [keys, setKeys] = React.useState<string[]>([]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (!title.trim()) return;
          const picked = catalog.filter((c) => keys.includes(getCompositeKey(c)));
          onCreate(title.trim(), note.trim(), picked);
        }}
        className="w-full max-w-md rounded-[26px] bg-[#0A0B0F] p-6 space-y-4"
        style={{ boxShadow: "0 36px 96px rgba(0,0,0,0.95)" }}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-heading text-lg font-bold text-[#F4F0E8]">New Collection</h3>
          <button
            type="button"
            onClick={onClose}
            className="text-[#8E8B82] hover:text-[#F4F0E8] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <input
          type="text"
          required
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Collection title..."
          className="w-full rounded-2xl bg-[#12141C] px-4 py-3 font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:outline-none"
        />
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Description..."
          className="w-full rounded-2xl bg-[#12141C] px-4 py-3 font-sans text-sm text-[#F4F0E8] placeholder-[#8E8B82] focus:outline-none"
        />

        <div className="max-h-48 overflow-y-auto no-scrollbar space-y-1">
          {catalog.map((c) => {
            const k = getCompositeKey(c);
            const active = keys.includes(k);
            return (
              <button
                key={k}
                type="button"
                onClick={() =>
                  setKeys((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k]))
                }
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2 font-sans text-xs cursor-pointer ${
                  active
                    ? "bg-[#D8BE94] text-[#040507] font-semibold"
                    : "bg-[#12141C] text-[#F4F0E8]"
                }`}
              >
                <span className="truncate">
                  {c.title} ({getItemYear(c)})
                </span>
                {active && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            );
          })}
        </div>

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full bg-[#12141C] px-4 py-2 font-sans text-xs text-[#8E8B82] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-full bg-[#F4F0E8] px-5 py-2 font-sans text-xs font-semibold text-[#040507] cursor-pointer"
          >
            Create Collection
          </button>
        </div>
      </form>
    </div>
  );
}

/* ──────────────────────────────────────────────────────────────────────────
 * VAULT MODAL (MOUNTS REAL LibraryExportBar + REAL ImportSection & RemoveImportedMovies)
 * ────────────────────────────────────────────────────────────────────────── */
export function VaultStudioModal({
  movies,
  collections,
  activities,
  onBatchImport,
  onCreateCollection,
  onClose,
}: {
  movies: Movie[];
  collections: Collection[];
  activities: TimelineActivity[];
  onBatchImport: (
    movies: Movie[],
    activities?: TimelineActivity[],
    batchMeta?: BatchImportMetadata
  ) => { added: number; updated: number; skipped: number };
  onCreateCollection: (
    title: string,
    color?: string,
    description?: string,
    initialMovies?: Movie[]
  ) => Collection;
  onClose: () => void;
}) {
  const [vaultTab, setVaultTab] = React.useState<"import" | "export" | "history">("import");

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/82 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col overflow-hidden rounded-[26px] bg-[#0A0B0F]"
        style={{ boxShadow: "0 36px 96px rgba(0,0,0,0.95)" }}
      >
        {/* Clean Sticky Header + 3-Tab Switcher */}
        <div className="px-6 sm:px-7 pt-6 pb-4 flex flex-col gap-4 shrink-0 bg-[#0A0B0F]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D8BE94]">
                My Library
              </p>
              <h3 className="font-heading text-2xl font-bold text-[#F4F0E8] tracking-tight mt-0.5">
                Import &amp; Export
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Import and Export"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-[#12141C] text-[#8E8B82] hover:bg-[#1B1E29] hover:text-[#F4F0E8] transition-colors cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="inline-flex self-start items-center gap-1 rounded-full bg-[#12141C] p-1">
            {(
              [
                { id: "import", label: "Import CSV" },
                { id: "export", label: "Export" },
                { id: "history", label: "Manage Imports" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setVaultTab(t.id)}
                className={`rounded-full px-4 py-1.5 font-sans text-xs font-medium transition-colors cursor-pointer ${
                  vaultTab === t.id
                    ? "bg-[#F4F0E8] text-[#040507] font-semibold"
                    : "text-[#8E8B82] hover:text-[#F4F0E8]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto no-scrollbar px-6 sm:px-7 pb-7">
          {vaultTab === "import" && (
            <ImportSection
              existingMovies={movies}
              onBatchImport={onBatchImport}
              onCreateCollection={onCreateCollection}
              section="import"
            />
          )}

          {vaultTab === "export" && (
            <LibraryExportBar
              movies={movies}
              collections={collections}
              activities={activities}
            />
          )}

          {vaultTab === "history" && (
            <ImportSection
              existingMovies={movies}
              onBatchImport={onBatchImport}
              onCreateCollection={onCreateCollection}
              section="history"
            />
          )}
        </div>
      </div>
    </div>
  );
}
