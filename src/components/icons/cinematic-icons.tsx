"use client";

import * as React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number | string;
}

/**
 * 1. Cineaste Screen Portal Icon (Legacy/Optional Home Mark)
 */
export function CinematicDashboardIcon({ className, size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M4 9.5A5.5 5.5 0 0 1 9.5 4h5A5.5 5.5 0 0 1 20 9.5v5a5.5 5.5 0 0 1-5.5 5.5h-5A5.5 5.5 0 0 1 4 14.5v-5Z" />
      <path d="M10 9.25 15.2 12 10 14.75Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 2. Bespoke Discover Icon — Horizon Prism Starlight
 * Minimal geometric diamond portal with a 4-point cinema star & celestial spark.
 */
export function CinematicDiscoverIcon({ className, size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M12 2.8c4.4 0 8.1 3.1 9 7.2" />
      <path d="M12 21.2c-4.4 0-8.1-3.1-9-7.2" />
      <path d="M12 6.4 13.7 10.3 17.6 12l-3.9 1.7L12 17.6l-1.7-3.9L6.4 12l3.9-1.7Z" />
      <circle cx="19" cy="5" r="1.25" fill="currentColor" stroke="none" />
      <circle cx="5" cy="19" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 3. Bespoke My Library Icon — Layered Archive Folios
 * Crisp asymmetric double-folio stack with ribbon bookmark notch.
 */
export function CinematicLibraryIcon({ className, size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M6.5 3.75h8.25a2.75 2.75 0 0 1 2.75 2.75v12.25l-4.1-2.55-4.15 2.55V6.5a2.75 2.75 0 0 0-2.75-2.75Z" />
      <path d="M4.25 7.75v9.5a3 3 0 0 0 3 3h10.5" />
      <circle cx="19.5" cy="16.25" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 4. Bespoke Cinema Search Emblem — Open-Arc Viewfinder Reticle
 */
export function CinematicSearchEmblem({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <circle cx="10.75" cy="10.75" r="6.5" />
      <path d="M15.6 15.6 20.5 20.5" strokeWidth="2.1" />
      <circle cx="10.75" cy="10.75" r="1.65" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 5. Bespoke Voice Wave Emblem
 */
export function CinematicVoiceWaveIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M4.5 10.5v3" />
      <path d="M8.25 7v10" />
      <path d="M12 4.25v15.5" />
      <path d="M15.75 7v10" />
      <path d="M19.5 10.5v3" />
    </svg>
  );
}

/**
 * 6. Bespoke Sculpted Filter Sifter — Minimal Tapered Prism
 */
export function CinematicFilterPrismIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M4.25 6.5h15.5" />
      <path d="M7.25 12h9.5" />
      <path d="M10.5 17.5h3" />
      <circle cx="15.5" cy="6.5" r="1.35" fill="currentColor" stroke="none" />
      <circle cx="9.25" cy="12" r="1.35" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 6b. Bespoke AI Mood Constellation Flare
 */
export function CinematicAiMoodIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M12 3.5 13.85 9.15 19.5 11l-5.65 1.85L12 18.5l-1.85-5.65L4.5 11l5.65-1.85Z" />
      <circle cx="18.25" cy="5.75" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="6.25" cy="17.75" r="1.05" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 7. Bespoke Quick Add — Open Viewfinder Corners + Crisp Plus
 */
export function CinematicQuickAddIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.95"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M7.5 3.75H5.75a2 2 0 0 0-2 2V7.5" />
      <path d="M16.5 3.75h1.75a2 2 0 0 1 2 2V7.5" />
      <path d="M7.5 20.25H5.75a2 2 0 0 1-2-2V16.5" />
      <path d="M16.5 20.25h1.75a2 2 0 0 0 2-2V16.5" />
      <path d="M12 8.25v7.5" />
      <path d="M8.25 12h7.5" />
    </svg>
  );
}

/**
 * 8. Bespoke Settings Icon — Precision Hexagonal Optical Aperture
 */
export function CinematicSettingsIcon({ className, size = 20, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M12 2.85 19.9 7.4v9.2L12 21.15 4.1 16.6V7.4L12 2.85Z" />
      <circle cx="12" cy="12" r="3.1" />
      <circle cx="12" cy="12" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 9. Bespoke Theme Crescent & Star Icon
 */
export function CinematicThemeMoonIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M19.8 14.2A7.8 7.8 0 0 1 9.8 4.2a7.8 7.8 0 1 0 10 10Z" />
      <circle cx="17.5" cy="6.5" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 10. Bespoke Theme Dawn Sun Icon
 */
export function CinematicThemeSunIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <circle cx="12" cy="12" r="4.25" />
      <path d="M12 2.75v2" />
      <path d="M12 19.25v2" />
      <path d="m5.45 5.45 1.4 1.4" />
      <path d="m17.15 17.15 1.4 1.4" />
      <path d="M2.75 12h2" />
      <path d="M19.25 12h2" />
      <path d="m5.45 18.55 1.4-1.4" />
      <path d="m17.15 6.85 1.4-1.4" />
    </svg>
  );
}

/**
 * 11. Cinematic Bookmark Icon (Watchlist Action)
 */
export function CinematicBookmarkIcon({
  className,
  size = 15,
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
    </svg>
  );
}

/**
 * 12. Cinematic Heart Icon (Favorite Action)
 */
export function CinematicHeartIcon({
  className,
  size = 15,
  filled = false,
  ...props
}: IconProps & { filled?: boolean }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

/**
 * 13. Cinematic Watched Check Icon (Completion Indicator)
 */
export function CinematicWatchedCheckIcon({
  className,
  size = 13,
  ...props
}: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
      {...props}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
