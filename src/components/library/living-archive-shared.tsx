"use client";

import * as React from "react";
import { getCompositeKey, isTvSeries } from "@/lib/media-identity";
import { getMovieLanguageLabel } from "@/lib/library-metadata";
import { formatYear } from "@/lib/utils";
import type { Collection, Movie } from "@/types";

export const TV_PROGRESS_KEY = "cineaste:library:tv_progress:v1";

const PALETTES: [string, string][] = [
  ["#0C0D11", "#1D2028"],
  ["#19120B", "#332215"],
  ["#120F1A", "#261E36"],
  ["#0D1018", "#1D2538"],
  ["#0B1418", "#172A32"],
  ["#0E1411", "#1D2B23"],
  ["#1A1010", "#361E1C"],
  ["#14110E", "#29221B"],
];

export function getPaletteForItem(item: Movie): [string, string] {
  const id = Math.abs(Number(item.tmdb_id || item.id || 0));
  return PALETTES[id % PALETTES.length] || PALETTES[0];
}

export function getArtworkUrl(
  item: Movie,
  kind: "poster" | "backdrop" = "poster"
): string | null {
  const path =
    kind === "backdrop"
      ? item.backdrop_path || item.poster_path
      : item.poster_path || item.backdrop_path;
  if (!path) return null;
  if (path.startsWith("http") || path.startsWith("data:")) return path;
  const size = kind === "backdrop" ? "w1280" : "w500";
  return `https://image.tmdb.org/t/p/${size}${path.startsWith("/") ? path : `/${path}`}`;
}

export function getItemYear(item: Movie): string {
  return formatYear(item.release_date || item.first_air_date) || "TBA";
}

export function getItemLanguage(item: Movie): string {
  if (!item.original_language) return "World";
  return getMovieLanguageLabel(item.original_language) || item.original_language.toUpperCase();
}

export function getItemCredit(item: Movie): string {
  if (isTvSeries(item)) {
    const creator = item.created_by?.[0]?.name || item.director;
    return creator || "TV Series";
  }
  return item.director || "Feature Film";
}

export function getFinishTimeLabel(runtimeMinutes?: number): string {
  const mins = runtimeMinutes && runtimeMinutes > 0 ? runtimeMinutes : 120;
  const finish = new Date(Date.now() + mins * 60000);
  const formatted = finish.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  return `${mins} min · Finishes around ${formatted}`;
}

export function collectionContainsMovie(col: Collection, movie: Movie): boolean {
  const targetId = Number(movie.tmdb_id || movie.id);
  const targetKey = getCompositeKey(movie);
  if (Array.isArray(col.movies)) {
    if (col.movies.some((m) => getCompositeKey(m) === targetKey)) return true;
  }
  if (Array.isArray(col.movie_ids)) {
    return col.movie_ids.some((id) => Number(id) === targetId);
  }
  return false;
}

export function getCollectionMovies(col: Collection, catalog: Movie[]): Movie[] {
  const seen = new Set<string>();
  const out: Movie[] = [];
  const byId = new Map<number, Movie>();
  const byKey = new Map<string, Movie>();

  for (const m of catalog) {
    byKey.set(getCompositeKey(m), m);
    const id = Number(m.tmdb_id || m.id);
    if (id && !byId.has(id)) byId.set(id, m);
  }

  if (Array.isArray(col.movies)) {
    for (const cm of col.movies) {
      const ck = getCompositeKey(cm);
      const canonical = byKey.get(ck) || cm;
      if (!seen.has(getCompositeKey(canonical))) {
        seen.add(getCompositeKey(canonical));
        out.push(canonical);
      }
    }
  }
  if (Array.isArray(col.movie_ids)) {
    for (const rawId of col.movie_ids) {
      const canonical = byId.get(Number(rawId));
      if (canonical && !seen.has(getCompositeKey(canonical))) {
        seen.add(getCompositeKey(canonical));
        out.push(canonical);
      }
    }
  }
  return out;
}

export function loadTvProgressMap(): Record<string, number> {
  if (typeof window === "undefined") return {};
  try {
    const raw = localStorage.getItem(TV_PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveTvProgressMap(map: Record<string, number>) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TV_PROGRESS_KEY, JSON.stringify(map));
  } catch {}
}

export function getTvTotals(item: Movie, progressMap: Record<string, number>) {
  const total = Math.max(1, Number(item.number_of_episodes || 10));
  const k = getCompositeKey(item);
  const stored = typeof progressMap[k] === "number" ? progressMap[k] : undefined;
  const watched =
    item.status === "watched"
      ? total
      : Math.max(0, Math.min(total, stored ?? 0));
  const pct = Math.round((watched / total) * 100);
  const nextEp = Math.min(total, watched + 1);
  return {
    total,
    watched,
    pct,
    nextCode: `S${String(Math.max(1, Math.min(item.number_of_seasons || 1, 1))).padStart(2, "0")} · E${String(nextEp).padStart(2, "0")}`,
  };
}

export function PosterArt({
  item,
  aspect = "poster",
  className = "",
}: {
  item: Movie;
  aspect?: "poster" | "backdrop";
  className?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const src = !failed ? getArtworkUrl(item, aspect) : null;
  const [c0, c1] = getPaletteForItem(item);

  React.useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div
      className={`relative overflow-hidden select-none ${
        aspect === "backdrop" ? "aspect-video" : "aspect-[2/3]"
      } ${className}`}
      style={{ background: `linear-gradient(155deg, ${c1} 0%, ${c0} 100%)` }}
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt={item.title}
          loading="lazy"
          draggable={false}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div className="flex h-full w-full flex-col justify-between p-4 text-[#F4F0E8]">
          <span className="font-mono text-[10px] uppercase tracking-widest text-[#8E8B82] tabular-nums">
            {getItemYear(item)}
          </span>
          <span className="font-heading text-sm font-semibold leading-snug line-clamp-2">
            {item.title}
          </span>
        </div>
      )}
    </div>
  );
}
