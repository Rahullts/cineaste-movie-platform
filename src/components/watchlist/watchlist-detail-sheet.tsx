"use client";

import * as React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  X,
  Star,
  Heart,
  Calendar,
  Clock,
  Trash2,
  ExternalLink,
  Film,
  CheckCircle2,
  Share2,
} from "lucide-react";
import { formatYear, formatRuntime } from "@/lib/utils";
import { getVerifiedExternalRatings } from "@/lib/external-ratings";
import { getTmdbImageUrl } from "@/lib/image-util";
import { StarRating } from "@/components/dashboard/star-rating";
import { tmdbFetchMovieCredits } from "@/lib/tmdb-service";
import { normalizeMovieCast } from "@/lib/tmdb-credits";
import {
  VaultMark,
  OrbitMark,
  CompletionFrameMark,
  CuratedStar,
} from "./watchlist-icons";
import type { Movie, MovieStatus } from "@/types";

interface WatchlistDetailSheetProps {
  movie: Movie | null;
  onClose: () => void;
  onUpdateStatus: (tmdbId: number, status: MovieStatus) => void;
  onUpdateRating: (tmdbId: number, rating?: number, review?: string) => void;
  onToggleFavorite: (movie: Movie) => void;
  onRemove: (id: number) => void;
  onTrackViewed?: (movie: Movie) => void;
}

/**
 * Cineaste Personal Film Archive — Detail Slide-Over Sheet
 * Deep charcoal drawer with full backdrop artwork, cast credits,
 * status switcher, 10-star rating, and review notes.
 */
export function WatchlistDetailSheet({
  movie,
  onClose,
  onUpdateStatus,
  onUpdateRating,
  onToggleFavorite,
  onRemove,
  onTrackViewed,
}: WatchlistDetailSheetProps) {
  const [userRating, setUserRating] = React.useState<number>(movie?.rating || 0);
  const [userReview, setUserReview] = React.useState<string>(movie?.review || "");
  const [cast, setCast] = React.useState<any[]>([]);
  const [isLoadingDetails, setIsLoadingDetails] = React.useState(false);

  React.useEffect(() => {
    if (movie) {
      onTrackViewed?.(movie);
      const tmdbId = movie.tmdb_id || movie.id;
      setUserRating(movie.rating || 0);
      setUserReview(movie.review || "");
      setCast([]);

      // Fetch movie-specific sorted cast credits strictly by tmdbId
      let isCancelled = false;
      async function loadDetails() {
        if (!tmdbId) return;
        setIsLoadingDetails(true);
        try {
          const res = await tmdbFetchMovieCredits(Number(tmdbId));
          if (!isCancelled && res.data && Number(res.data.id) === Number(tmdbId)) {
            setCast(normalizeMovieCast(res.data.cast).slice(0, 10));
          }
        } catch {
          // clean fallback
        } finally {
          if (!isCancelled) setIsLoadingDetails(false);
        }
      }
      loadDetails();
      return () => {
        isCancelled = true;
      };
    }
  }, [movie]);

  if (!movie) return null;

  const backdropUrl = getTmdbImageUrl(movie.backdrop_path, "w1280");
  const posterUrl = getTmdbImageUrl(movie.poster_path, "w500");

  const genreNames = (movie.genres || [])
    .map((g: any) => (typeof g === "string" ? g : g?.name || ""))
    .filter(Boolean);

  const handleRatingChange = (newRating: number) => {
    setUserRating(newRating);
    onUpdateRating(movie.tmdb_id || movie.id, newRating, userReview);
  };

  const handleReviewBlur = () => {
    onUpdateRating(movie.tmdb_id || movie.id, userRating, userReview);
  };

  const statuses: { key: MovieStatus; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }[] = [
    { key: "want", label: "In Watchlist", icon: VaultMark },
    { key: "watching", label: "Watching", icon: OrbitMark },
    { key: "watched", label: "Watched", icon: CompletionFrameMark },
    { key: "dropped", label: "Dropped", icon: Trash2 },
  ];

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Dimmed Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/75 backdrop-blur-sm transition-opacity animate-fadeIn"
      />

      {/* Slide-Over Drawer Container */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-xl bg-[#101118] shadow-2xl flex flex-col overflow-y-auto no-scrollbar animate-slideLeft">
          {/* Header Backdrop Banner */}
          <div className="relative h-64 sm:h-72 w-full bg-[#14151F] shrink-0 overflow-hidden">
            {backdropUrl ? (
              <Image
                src={backdropUrl}
                alt={movie.title}
                fill
                priority
                className="object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[#9496A1]">
                <Film className="w-12 h-12 opacity-30" />
              </div>
            )}

            {/* Gradient Scrims */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#101118] via-[#101118]/60 to-transparent" />
            <div className="absolute inset-0 bg-gradient-to-r from-[#101118]/70 via-transparent to-transparent" />

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="absolute top-4 right-4 w-9 h-9 rounded-full bg-black/70 hover:bg-black text-[#9496A1] hover:text-white flex items-center justify-center transition backdrop-blur-md z-10 cursor-pointer"
              title="Close drawer (Esc)"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Floating Poster & Title Overlay */}
            <div className="absolute bottom-4 left-5 right-5 flex items-end gap-4">
              <div className="relative w-20 sm:w-24 aspect-[2/3] rounded-xl overflow-hidden bg-[#14151F] shadow-2xl shrink-0">
                {posterUrl ? (
                  <Image
                    src={posterUrl}
                    alt={movie.title}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#9496A1]">
                    <Film className="w-6 h-6 opacity-40" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0 pb-1">
                <span className="text-[11px] uppercase tracking-wider text-[#00D878] font-semibold">
                  Archive Record
                </span>
                <h2 className="text-xl sm:text-2xl font-heading font-bold text-white truncate leading-tight mt-0.5">
                  {movie.title}
                </h2>
                <div className="flex items-center gap-3 text-xs text-[#9496A1] mt-1">
                  <span>{formatYear(movie.release_date)}</span>
                  {movie.runtime ? <span>• {formatRuntime(movie.runtime)}</span> : null}
                  {(() => {
                    const ext = getVerifiedExternalRatings(movie).primary;
                    if (!ext) return null;
                    return (
                      <span title={`Verified ${ext.source} Rating`} className="flex items-center gap-1 text-[#FBBF24]">
                        <Star className="w-3 h-3 fill-current" />
                        <span className="text-[11px] text-white/75">{ext.shortLabel}</span>
                        {ext.formatted}
                      </span>
                    );
                  })()}
                </div>
              </div>
            </div>
          </div>

          {/* Drawer Body */}
          <div className="p-5 sm:p-7 space-y-6 flex-1">
            {/* Status Switcher Strip */}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wider text-[#9496A1] font-semibold">
                Viewing Status
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {statuses.map((s) => {
                  const isCurrent = (movie.status || "want") === s.key;
                  const Icon = s.icon;
                  return (
                    <button
                      key={s.key}
                      type="button"
                      onClick={() => onUpdateStatus(movie.tmdb_id || movie.id, s.key)}
                      className={`h-10 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                        isCurrent
                          ? "bg-[#00D878] text-black shadow-md shadow-[#00D878]/15"
                          : "bg-[#161824] text-[#9496A1] hover:text-white hover:bg-[#1D2030]"
                      }`}
                    >
                      <Icon size={14} className={isCurrent ? "text-black" : "text-[#9496A1]"} />
                      <span>{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Personal Rating Strip */}
            <div className="p-4 rounded-2xl bg-[#161824] space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs uppercase tracking-wider text-[#9496A1] font-semibold">
                  Personal Rating
                </span>
                <span className="text-xs font-semibold text-[#00D878]">
                  {userRating > 0 ? `${userRating} / 10` : "Not Rated"}
                </span>
              </div>
              <div className="flex items-center gap-1 pt-1">
                <StarRating
                  value={userRating}
                  onChange={handleRatingChange}
                  max={10}
                  size={20}
                  readOnly={false}
                />
              </div>
            </div>

            {/* Quick Actions Row: Favorite & Link */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onToggleFavorite(movie)}
                className={`flex-1 h-11 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer ${
                  movie.is_favorite
                    ? "bg-rose-500/20 text-rose-400"
                    : "bg-[#161824] text-[#9496A1] hover:text-rose-400 hover:bg-[#1D2030]"
                }`}
              >
                <Heart className={`w-4 h-4 ${movie.is_favorite ? "fill-current" : ""}`} />
                <span>{movie.is_favorite ? "Favorited in Archive" : "Add to Favorites"}</span>
              </button>

              <Link
                href={`/discover?q=${encodeURIComponent(movie.title)}`}
                className="h-11 px-4 rounded-xl bg-[#161824] text-xs font-semibold text-[#9496A1] hover:text-white hover:bg-[#1D2030] flex items-center gap-1.5 transition"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Find More</span>
              </Link>
            </div>

            {/* Review Notes Area */}
            <div className="space-y-2">
              <label className="text-xs uppercase tracking-wider text-[#9496A1] font-semibold flex items-center justify-between">
                <span>Personal Notes & Review</span>
                <span className="text-[11px] text-[#9496A1]/65 normal-case">
                  Auto-saved on blur
                </span>
              </label>
              <textarea
                value={userReview}
                onChange={(e) => setUserReview(e.target.value)}
                onBlur={handleReviewBlur}
                placeholder="Write your cinematic impressions, thoughts, and memory anchors..."
                rows={4}
                className="w-full p-3.5 rounded-2xl bg-[#161824] focus:bg-[#1B1E2D] text-xs sm:text-sm text-white placeholder:text-[#9496A1]/50 outline-none border-0 resize-none transition"
              />
            </div>

            {/* Synopsis Overview */}
            {movie.overview && (
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-wider text-[#9496A1] font-semibold">
                  Synopsis
                </h3>
                <p className="text-xs sm:text-sm text-[#F3F4F6]/85 leading-relaxed font-sans">
                  {movie.overview}
                </p>
              </div>
            )}

            {/* Genres */}
            {genreNames.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-wider text-[#9496A1] font-semibold">
                  Genres
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {genreNames.map((g) => (
                    <span
                      key={g}
                      className="px-3 py-1 rounded-full bg-[#161824] text-xs font-medium text-[#D1D5DB]"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Top Cast List */}
            {cast.length > 0 && (
              <div className="space-y-2">
                <h3 className="text-xs uppercase tracking-wider text-[#9496A1] font-semibold">
                  Key Cast
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  {cast.map((actor: any) => {
                    const card = (
                      <div className="p-2.5 rounded-xl bg-[#161824] hover:bg-[#1E2130] flex items-center gap-2.5 transition">
                        <div className="w-8 h-10 rounded-lg overflow-hidden bg-[#101118] relative shrink-0">
                          {actor.profile_path ? (
                            <Image
                              src={getTmdbImageUrl(actor.profile_path, "w185") || ""}
                              alt={actor.name}
                              fill
                              className="object-cover object-top"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-[11px] text-[#9496A1]">
                              {actor.name.charAt(0)}
                            </div>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">
                            {actor.name}
                          </p>
                          <p className="text-[11px] text-[#9496A1] truncate">
                            {actor.character || "Cast"}
                          </p>
                        </div>
                      </div>
                    );
                    return actor.id ? (
                      <Link key={`${actor.id}-${actor.character || ""}`} href={`/person/${actor.id}`} onClick={onClose}>
                        {card}
                      </Link>
                    ) : (
                      <div key={actor.name}>{card}</div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Danger Zone: Remove Film */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onRemove(movie.tmdb_id || movie.id)}
                className="w-full h-10 rounded-xl bg-red-500/15 hover:bg-red-500/20 text-red-400 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Remove from Personal Archive</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
