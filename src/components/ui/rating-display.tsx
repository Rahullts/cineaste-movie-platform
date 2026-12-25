"use client";

import * as React from "react";
import { getVerifiedExternalRatings, type ExternalRatingSourceInput } from "@/lib/external-ratings";
import { cn } from "@/lib/utils";

interface RatingDisplayProps {
  sourceData?: ExternalRatingSourceInput | null;
  variant?: "inline" | "panel" | "compact";
  showUnavailable?: boolean;
  className?: string;
}

/**
 * Shared Cineaste rating renderer.
 * Displays verified IMDb ratings on a consistent 10-point scale (e.g. "IMDb 8.5/10").
 * Never renders TMDB vote_average or Letterboxd scores.
 */
export function RatingDisplay({
  sourceData,
  variant = "inline",
  showUnavailable = false,
  className,
}: RatingDisplayProps) {
  const { imdb } = getVerifiedExternalRatings(sourceData);

  if (variant === "panel") {
    return (
      <div className={cn("flex flex-col", className)}>
        <span className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
          IMDb
        </span>
        {imdb ? (
          <>
            <div className="flex items-baseline gap-1 mt-1 tabular-nums">
              <span className="font-heading text-3xl font-bold text-foreground">
                {imdb.scoreText}
              </span>
              <span className="text-xs text-muted-foreground">/10</span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Verified IMDb rating · 10-point scale
            </span>
          </>
        ) : (
          <>
            <div className="flex items-baseline gap-1 mt-1 tabular-nums">
              <span className="font-heading text-2xl font-semibold text-muted-foreground/70">
                —
              </span>
            </div>
            <span className="text-[11px] text-muted-foreground">
              Unavailable
            </span>
          </>
        )}
      </div>
    );
  }

  if (variant === "compact") {
    if (!imdb && !showUnavailable) return null;
    return (
      <span
        data-testid="rating-compact"
        className={cn("inline-flex items-center gap-1.5 text-[11px] tabular-nums", className)}
      >
        {imdb ? (
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <span className="text-muted-foreground font-medium">IMDb</span>
            <span>{imdb.formatted}</span>
          </span>
        ) : (
          <span className="text-muted-foreground">IMDb —</span>
        )}
      </span>
    );
  }

  if (!imdb && !showUnavailable) return null;

  return (
    <span
      data-testid="rating-inline"
      className={cn("inline-flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm tabular-nums", className)}
    >
      {imdb ? (
        <span
          title="IMDb rating (10-point scale)"
          className="inline-flex items-center gap-1.5 font-semibold text-foreground"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            IMDb
          </span>
          <span>{imdb.formatted}</span>
        </span>
      ) : (
        <span className="text-xs text-muted-foreground">IMDb —</span>
      )}
    </span>
  );
}
