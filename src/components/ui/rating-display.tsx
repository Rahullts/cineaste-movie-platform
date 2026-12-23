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
 * Displays ONLY IMDb and Letterboxd on a consistent 10-point scale (e.g. "IMDb 8.5/10").
 * Never renders TMDB vote_average or invents a combined score.
 */
export function RatingDisplay({
  sourceData,
  variant = "inline",
  showUnavailable = false,
  className,
}: RatingDisplayProps) {
  const { imdb, letterboxd } = getVerifiedExternalRatings(sourceData);

  if (variant === "panel") {
    return (
      <div className={cn("grid grid-cols-2 gap-4", className)}>
        <div>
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
                Verified source · 10-point scale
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

        <div>
          <span className="block text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">
            Letterboxd
          </span>
          {letterboxd ? (
            <>
              <div className="flex items-baseline gap-1 mt-1 tabular-nums">
                <span className="font-heading text-3xl font-bold text-foreground">
                  {letterboxd.scoreText}
                </span>
                <span className="text-xs text-muted-foreground">/10</span>
              </div>
              <span className="text-[11px] text-muted-foreground">
                {letterboxd.originalScale === 5
                  ? `${letterboxd.rawScore.toFixed(1)}/5 converted (×2)`
                  : "10-point scale"}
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
                Unavailable (official API required)
              </span>
            </>
          )}
        </div>
      </div>
    );
  }

  if (variant === "compact") {
    if (!imdb && !letterboxd && !showUnavailable) return null;
    return (
      <span
        data-testid="rating-compact"
        className={cn("inline-flex items-center gap-2 text-[11px] tabular-nums", className)}
      >
        {imdb && (
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <span className="text-muted-foreground font-medium">IMDb</span>
            <span>{imdb.formatted}</span>
          </span>
        )}
        {letterboxd && (
          <span className="inline-flex items-center gap-1 font-semibold text-foreground">
            <span className="text-muted-foreground font-medium">LB</span>
            <span>{letterboxd.formatted}</span>
          </span>
        )}
        {!imdb && !letterboxd && showUnavailable && (
          <span className="text-muted-foreground">Ratings unavailable</span>
        )}
      </span>
    );
  }

  // inline variant (heroes & detail headers)
  if (!imdb && !letterboxd && !showUnavailable) return null;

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
      ) : showUnavailable ? (
        <span className="text-xs text-muted-foreground">IMDb —</span>
      ) : null}

      {letterboxd ? (
        <span
          title={
            letterboxd.originalScale === 5
              ? `Letterboxd ${letterboxd.rawScore.toFixed(1)}/5 converted to ${letterboxd.formatted}`
              : "Letterboxd rating (10-point scale)"
          }
          className="inline-flex items-center gap-1.5 font-semibold text-foreground"
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Letterboxd
          </span>
          <span>{letterboxd.formatted}</span>
        </span>
      ) : showUnavailable ? (
        <span className="text-xs text-muted-foreground">Letterboxd —</span>
      ) : null}
    </span>
  );
}
