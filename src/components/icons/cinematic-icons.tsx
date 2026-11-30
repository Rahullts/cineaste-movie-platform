"use client";

import * as React from "react";

export interface IconProps extends React.SVGProps<SVGSVGElement> {
  className?: string;
  size?: number | string;
}

/**
 * 1. Fresh Home / Sanctuary Cinema Portal Icon (Dashboard)
 * Sculptural arched cinema facade with warm inner hearth frame.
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
      className={className}
      {...props}
    >
      <path d="M3.5 10.2 12 3.2l8.5 7v9.3a2.2 2.2 0 0 1-2.2 2.2H5.7a2.2 2.2 0 0 1-2.2-2.2v-9.3z" />
      <path d="M9.5 21.7V14a2.5 2.5 0 0 1 5 0v7.7" />
      <circle cx="12" cy="8.7" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 2. Fresh Discover / Star-Compass Portal Icon (Discover)
 * Faceted 4-point cinema star nestled inside a celestial orbital ring.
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
      className={className}
      {...props}
    >
      <circle cx="12" cy="12" r="9.25" strokeDasharray="36 6" />
      <path d="M12 6.2 13.75 10.25 17.8 12l-4.05 1.75L12 17.8l-1.75-4.05L6.2 12l4.05-1.75Z" />
      <circle cx="18.2" cy="5.8" r="1.25" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 3. Fresh Archive / Layered Collector Deck Icon (My Library)
 * Dimensional layered film cards with arched collector notch.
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
      className={className}
      {...props}
    >
      <rect x="4" y="6.5" width="13.5" height="14.5" rx="3" />
      <path d="M8 3.5h9a3 3 0 0 1 3 3v11" />
      <path d="M8.2 11.2h5.1" />
      <path d="M8.2 14.8h3.4" />
      <circle cx="14.4" cy="15.2" r="1.15" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 4. Fresh Cinema Lens / Command Spark Search Emblem
 * Replaces the standard plain magnifying glass with a bespoke optical viewfinder + starflare.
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
      className={className}
      {...props}
    >
      <path d="M10.8 4.2a6.6 6.6 0 1 0 6.6 6.6" />
      <path d="M15.8 15.8 20.5 20.5" strokeWidth="2.2" />
      <path d="M10.8 7.6v6.4M7.6 10.8h6.4" strokeWidth="1.5" opacity="0.55" />
      <path d="M17.8 3.2 18.6 5.4 20.8 6.2 18.6 7 17.8 9.2 17 7 14.8 6.2 17 5.4Z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 5. Fresh Acoustic Voice Wave Emblem (Voice Search)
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
      className={className}
      {...props}
    >
      <path d="M5 10v4" />
      <path d="M8.5 7v10" />
      <path d="M12 4.5v15" />
      <path d="M15.5 7v10" />
      <path d="M19 10v4" />
    </svg>
  );
}

/**
 * 6. Fresh Sculpted Prism / Filter Sifter Icon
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
      className={className}
      {...props}
    >
      <path d="M4.5 6.5h15" />
      <circle cx="9" cy="6.5" r="2" fill="var(--surface, #101118)" />
      <path d="M4.5 12h15" />
      <circle cx="15" cy="12" r="2" fill="var(--surface, #101118)" />
      <path d="M4.5 17.5h15" />
      <circle cx="10.5" cy="17.5" r="2" fill="var(--surface, #101118)" />
    </svg>
  );
}

/**
 * 6b. Fresh AI Mood Celestial Sparkle-Wave Icon
 * Distinct from Filters sliders so mobile search bars stay crystal clear.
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
      className={className}
      {...props}
    >
      <path d="M12 3.2 14 9l5.8 2L14 13l-2 5.8L10 13l-5.8-2L10 9Z" />
      <circle cx="18.2" cy="5.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="5.8" cy="18.2" r="1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/**
 * 7. Fresh Quick-Add Slate Spark Icon
 */
export function CinematicQuickAddIcon({ className, size = 18, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...props}
    >
      <rect x="3.5" y="3.5" width="17" height="17" rx="5.5" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </svg>
  );
}

/**
 * 8. Cinematic Console / Adjustment Console (Settings)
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
      className={className}
      {...props}
    >
      <line x1="3" y1="6" x2="21" y2="6" />
      <line x1="3" y1="12" x2="21" y2="12" />
      <line x1="3" y1="18" x2="21" y2="18" />
      <circle cx="8" cy="6" r="2.2" fill="var(--surface, #101118)" stroke="currentColor" strokeWidth="1.85" />
      <circle cx="16" cy="12" r="2.2" fill="var(--surface, #101118)" stroke="currentColor" strokeWidth="1.85" />
      <circle cx="10" cy="18" r="2.2" fill="var(--surface, #101118)" stroke="currentColor" strokeWidth="1.85" />
    </svg>
  );
}

/**
 * 9. Cinematic Bookmark Icon (Watchlist Action)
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
      className={className}
      {...props}
    >
      <path d="M5 4a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v18l-7-4-7 4V4z" />
    </svg>
  );
}

/**
 * 10. Cinematic Heart Icon (Favorite Action)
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
      className={className}
      {...props}
    >
      <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
    </svg>
  );
}

/**
 * 11. Cinematic Watched Check Icon (Completion Indicator)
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
      className={className}
      {...props}
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}
