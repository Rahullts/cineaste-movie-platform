"use client";

import * as React from "react";
import { tmdbFetch } from "@/lib/tmdb-service";
import { filterSafePublicMovies } from "@/lib/content-safety";
import { getCompositeKey } from "@/lib/media-identity";
import { TMDB_GENRES } from "@/lib/constants/tmdb-genres";
import type { Movie } from "@/types";

export interface ProfileAura {
  id: string;
  label: string;
  c1: string;
  c2: string;
  dot: string;
  accent: string;
}

export const PROFILE_AURAS: ProfileAura[] = [
  {
    id: "violet",
    label: "Prism",
    c1: "rgba(139, 92, 246, 0.48)",
    c2: "rgba(56, 189, 248, 0.34)",
    dot: "#A78BFA",
    accent: "#C4B5FD",
  },
  {
    id: "amber",
    label: "35mm Gold",
    c1: "rgba(245, 158, 11, 0.48)",
    c2: "rgba(244, 63, 94, 0.32)",
    dot: "#FBBF24",
    accent: "#FCD34D",
  },
  {
    id: "emerald",
    label: "Lumon",
    c1: "rgba(45, 212, 191, 0.46)",
    c2: "rgba(16, 185, 129, 0.32)",
    dot: "#34D399",
    accent: "#6EE7B7",
  },
  {
    id: "crimson",
    label: "Noir Rose",
    c1: "rgba(244, 63, 94, 0.46)",
    c2: "rgba(168, 85, 247, 0.34)",
    dot: "#FB7185",
    accent: "#FDA4AF",
  },
];

export const HEADER_AURA_STORAGE_KEY = "cineaste:header_aura:v1";
export const HEADER_TILT_STORAGE_KEY = "cineaste:header_tilt:v1";
export const HEADER_SPOILER_STORAGE_KEY = "cineaste:header_spoiler:v1";
export const HEADER_SIGNATURE_STORAGE_KEY = "cineaste:header_signature:v1";

export function loadStoredAura(): ProfileAura {
  if (typeof window === "undefined") return PROFILE_AURAS[0];
  try {
    const id = localStorage.getItem(HEADER_AURA_STORAGE_KEY);
    return PROFILE_AURAS.find((a) => a.id === id) || PROFILE_AURAS[0];
  } catch {
    return PROFILE_AURAS[0];
  }
}

export function saveStoredAura(aura: ProfileAura) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(HEADER_AURA_STORAGE_KEY, aura.id);
  } catch {}
}

export const GENRE_SPECTRUM_COLORS: Record<string, string> = {
  "Sci-Fi": "#38BDF8",
  "Science Fiction": "#38BDF8",
  Crime: "#FB923C",
  Thriller: "#F43F5E",
  Mystery: "#2DD4BF",
  Drama: "#A78BFA",
  Horror: "#94A3B8",
  Action: "#FBBF24",
  Comedy: "#34D399",
  Romance: "#F472B6",
  Animation: "#60A5FA",
  Adventure: "#F59E0B",
  Fantasy: "#C084FC",
  History: "#D4A373",
};

const GENRE_NAME_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

const FILM_GLOW_SWATCHES = [
  { glow: "rgba(245, 158, 66, 0.44)", glow2: "rgba(180, 83, 9, 0.30)", accent: "#FBBF24", p0: "#2B180B", p1: "#6B3B16" },
  { glow: "rgba(45, 212, 191, 0.42)", glow2: "rgba(16, 185, 129, 0.30)", accent: "#5EEAD4", p0: "#0A2422", p1: "#1B5E56" },
  { glow: "rgba(56, 189, 248, 0.44)", glow2: "rgba(99, 102, 241, 0.32)", accent: "#7DD3FC", p0: "#0F1A2B", p1: "#274673" },
  { glow: "rgba(244, 63, 94, 0.42)", glow2: "rgba(168, 85, 247, 0.32)", accent: "#FDA4AF", p0: "#290F18", p1: "#631D36" },
  { glow: "rgba(52, 211, 153, 0.42)", glow2: "rgba(14, 165, 233, 0.28)", accent: "#6EE7B7", p0: "#0D2118", p1: "#22543D" },
  { glow: "rgba(167, 139, 250, 0.42)", glow2: "rgba(244, 114, 182, 0.30)", accent: "#C4B5FD", p0: "#17142B", p1: "#3D2B63" },
];

export function getFilmGlow(movie?: Movie | null) {
  const seed = Number(movie?.tmdb_id || movie?.id || 0);
  return FILM_GLOW_SWATCHES[Math.abs(seed) % FILM_GLOW_SWATCHES.length];
}

export function getMovieGenreLabels(movie?: Movie | null, max = 2): string[] {
  if (!movie) return [];
  if (Array.isArray(movie.genres) && movie.genres.length > 0) {
    return movie.genres
      .slice(0, max)
      .map((g: any) => (typeof g === "string" ? g : g?.name))
      .filter(Boolean);
  }
  const ids = movie.genre_ids;
  if (Array.isArray(ids) && ids.length > 0) {
    return ids
      .slice(0, max)
      .map((id) => GENRE_NAME_MAP.get(id))
      .filter((n): n is string => Boolean(n));
  }
  return [];
}

export function getGlassPosterUrl(movie?: Movie | null, size = 342): string | null {
  const p = movie?.poster_path;
  if (!p) return null;
  if (p.startsWith("http")) return p;
  const clean = p.startsWith("/") ? p : `/${p}`;
  return `https://image.tmdb.org/t/p/w${size}${clean}`;
}

export function getGlassBackdropUrl(movie?: Movie | null, size = 780): string | null {
  const b = movie?.backdrop_path || movie?.poster_path;
  if (!b) return null;
  if (b.startsWith("http")) return b;
  const clean = b.startsWith("/") ? b : `/${b}`;
  return `https://image.tmdb.org/t/p/w${size}${clean}`;
}

/**
 * Shared living chromatic light filament divider (borderless optical signature)
 */
export function LightFilament({
  mode = "idle",
  accent = "#C4B5FD",
  typing = false,
}: {
  mode?: "idle" | "ai" | "voice";
  accent?: string;
  typing?: boolean;
}) {
  if (mode === "voice") {
    const heights = [40, 75, 100, 62, 92, 54, 88, 66, 38];
    return (
      <div className="flex h-4 w-full items-center justify-center gap-1.5" aria-hidden="true">
        {heights.map((h, i) => (
          <span
            key={i}
            className={`w-[3px] rounded-full ${i % 2 === 0 ? "voice-wave-a" : "voice-wave-b"}`}
            style={{
              height: `${Math.max(5, Math.round((h / 100) * 14))}px`,
              animationDelay: `${i * 0.09}s`,
              background: "linear-gradient(180deg, #6EE7B7 0%, #2DD4BF 55%, #38BDF8 100%)",
              boxShadow: "0 0 10px rgba(45, 212, 191, 0.72)",
            }}
          />
        ))}
      </div>
    );
  }

  if (mode === "ai") {
    return (
      <div
        className="relative h-[2px] w-full overflow-hidden rounded-full bg-white/[0.08]"
        aria-hidden="true"
      >
        <div
          className="h-full w-full prism-slide-fast"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, #A78BFA 22%, #F472B6 50%, #38BDF8 78%, transparent 100%)",
            boxShadow: "0 0 14px rgba(167, 139, 250, 0.85)",
          }}
        />
      </div>
    );
  }

  return (
    <div
      className="relative h-[1.5px] w-full overflow-hidden rounded-full bg-white/[0.08]"
      aria-hidden="true"
    >
      <div
        className={`h-full w-full ${typing ? "prism-slide" : "prism-slide-slow"}`}
        style={{
          background: `linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 25%, ${accent} 50%, rgba(255,255,255,0.22) 75%, transparent 100%)`,
          boxShadow: `0 0 12px ${accent}`,
        }}
      />
    </div>
  );
}

let cachedTrendingPool: Movie[] | null = null;
let inflightTrendingPromise: Promise<Movie[]> | null = null;

/**
 * Fetches a small real trending pool via our server-proxied /api/tmdb endpoint
 * (zero client-exposed API keys) for idle glass popovers.
 */
export function useHeaderTrendingPool(active: boolean) {
  const [pool, setPool] = React.useState<Movie[]>(() => cachedTrendingPool || []);
  const [isLoading, setIsLoading] = React.useState(false);

  React.useEffect(() => {
    if (!active) return;
    if (cachedTrendingPool && cachedTrendingPool.length > 0) {
      setPool(cachedTrendingPool);
      return;
    }
    let cancelled = false;
    setIsLoading(true);
    if (!inflightTrendingPromise) {
      inflightTrendingPromise = tmdbFetch({ action: "trending", window: "week", page: 1 })
        .then((res) => {
          const safe = filterSafePublicMovies(res.results || []);
          const seen = new Set<string>();
          const deduped: Movie[] = [];
          for (const m of safe) {
            const k = getCompositeKey(m);
            if (!m.tmdb_id || !m.poster_path || seen.has(k)) continue;
            seen.add(k);
            deduped.push(m);
            if (deduped.length >= 10) break;
          }
          cachedTrendingPool = deduped;
          return deduped;
        })
        .catch(() => [])
        .finally(() => {
          inflightTrendingPromise = null;
        });
    }
    inflightTrendingPromise.then((items) => {
      if (!cancelled) {
        setPool(items);
        setIsLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [active]);

  return { pool, isLoading };
}
