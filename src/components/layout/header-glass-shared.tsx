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
    id: "obsidian",
    label: "Obsidian",
    c1: "rgba(255, 255, 255, 0.07)",
    c2: "rgba(161, 161, 170, 0.05)",
    dot: "#E4E4E7",
    accent: "#D4D4D8",
  },
  {
    id: "lumon",
    label: "Lumon",
    c1: "rgba(45, 212, 191, 0.09)",
    c2: "rgba(16, 185, 129, 0.05)",
    dot: "#34D399",
    accent: "#6EE7B7",
  },
  {
    id: "gold",
    label: "Gold",
    c1: "rgba(245, 158, 11, 0.09)",
    c2: "rgba(217, 119, 6, 0.04)",
    dot: "#FBBF24",
    accent: "#FDE68A",
  },
  {
    id: "rose",
    label: "Rose",
    c1: "rgba(244, 63, 94, 0.09)",
    c2: "rgba(190, 24, 93, 0.04)",
    dot: "#FB7185",
    accent: "#FDA4AF",
  },
];

const LEGACY_AURA_MAP: Record<string, string> = {
  violet: "obsidian",
  emerald: "lumon",
  amber: "gold",
  crimson: "rose",
};

/**
 * Shared Smoked Pure-Black Obsidian Glass Token (zero muddy teal/green or whitish bleed)
 */
export const SMOKED_GLASS_STYLE: React.CSSProperties = {
  background:
    "linear-gradient(160deg, rgba(16, 16, 18, 0.90) 0%, rgba(6, 6, 8, 0.95) 55%, rgba(2, 2, 3, 0.98) 100%)",
  backdropFilter: "blur(42px) saturate(105%) brightness(0.62)",
  WebkitBackdropFilter: "blur(42px) saturate(105%) brightness(0.62)",
  boxShadow:
    "0 40px 104px -16px rgba(0, 0, 0, 0.98), inset 0 1px 0 rgba(255, 255, 255, 0.085)",
};

export const HEADER_AURA_STORAGE_KEY = "cineaste:header_aura:v1";
export const HEADER_TILT_STORAGE_KEY = "cineaste:header_tilt:v1";
export const HEADER_SPOILER_STORAGE_KEY = "cineaste:header_spoiler:v1";
export const HEADER_SIGNATURE_STORAGE_KEY = "cineaste:header_signature:v1";

export function loadStoredAura(): ProfileAura {
  if (typeof window === "undefined") return PROFILE_AURAS[0];
  try {
    const rawId = localStorage.getItem(HEADER_AURA_STORAGE_KEY);
    if (!rawId) return PROFILE_AURAS[0];
    const mappedId = LEGACY_AURA_MAP[rawId] || rawId;
    return PROFILE_AURAS.find((a) => a.id === mappedId) || PROFILE_AURAS[0];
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
  Crime: "#3B82F6",
  Thriller: "#60A5FA",
  Mystery: "#2563EB",
  Drama: "#818CF8",
  Horror: "#64748B",
  Action: "#0EA5E9",
  Comedy: "#93C5FD",
  Romance: "#818CF8",
  Animation: "#38BDF8",
  Adventure: "#0EA5E9",
  Fantasy: "#60A5FA",
  History: "#64748B",
};

const GENRE_NAME_MAP = new Map<number, string>(TMDB_GENRES.map((g) => [g.id, g.name]));

const FILM_GLOW_SWATCHES = [
  { glow: "rgba(255, 255, 255, 0.08)", glow2: "rgba(161, 161, 170, 0.05)", accent: "#E4E4E7", p0: "#09090B", p1: "#18181B" },
  { glow: "rgba(255, 255, 255, 0.07)", glow2: "rgba(113, 113, 122, 0.05)", accent: "#D4D4D8", p0: "#09090B", p1: "#18181B" },
  { glow: "rgba(45, 212, 191, 0.09)", glow2: "rgba(16, 185, 129, 0.05)", accent: "#6EE7B7", p0: "#09090B", p1: "#18181B" },
  { glow: "rgba(245, 158, 11, 0.08)", glow2: "rgba(217, 119, 6, 0.04)", accent: "#FDE68A", p0: "#09090B", p1: "#18181B" },
  { glow: "rgba(244, 63, 94, 0.08)", glow2: "rgba(190, 24, 93, 0.04)", accent: "#FDA4AF", p0: "#09090B", p1: "#18181B" },
  { glow: "rgba(255, 255, 255, 0.07)", glow2: "rgba(161, 161, 170, 0.04)", accent: "#D4D4D8", p0: "#09090B", p1: "#18181B" },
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
              background: "linear-gradient(180deg, #BAE6FD 0%, #38BDF8 55%, #2563EB 100%)",
              boxShadow: "0 0 10px rgba(56, 189, 248, 0.65)",
            }}
          />
        ))}
      </div>
    );
  }

  if (mode === "ai") {
    return (
      <div
        className="relative h-[2px] w-full overflow-hidden rounded-full bg-blue-300/[0.08]"
        aria-hidden="true"
      >
        <div
          className="h-full w-full prism-slide-fast"
          style={{
            background:
              "linear-gradient(90deg, transparent 0%, #1D4ED8 22%, #3B82F6 48%, #38BDF8 74%, transparent 100%)",
            boxShadow: "0 0 14px rgba(59, 130, 246, 0.80)",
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
          background:
            "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.22) 25%, rgba(255,255,255,0.68) 50%, rgba(255,255,255,0.22) 75%, transparent 100%)",
          boxShadow: "0 0 10px rgba(255, 255, 255, 0.35)",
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
