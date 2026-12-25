"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Minimal sculpted guest silhouette (matches new Cineaste Profile Trigger).
 */
export function GuestProfileGlyph({
  size = 15,
  className,
}: {
  size?: number;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="8.5" r="3.2" />
      <path d="M6.5 19.2c1.1-2.8 3.2-4.2 5.5-4.2s4.4 1.4 5.5 4.2" />
    </svg>
  );
}

/**
 * Logged-in stencil-cut monogram crest.
 * Uses the exact architectural stencil-cut 'R' crest for 'R' initials,
 * and a balanced Outfit uppercase monogram for any other initial.
 */
export function MonogramCrest({
  initial = "C",
  size = 15,
  className,
  style,
}: {
  initial?: string;
  size?: number;
  className?: string;
  style?: React.CSSProperties;
}) {
  const letter = (initial || "C").trim().charAt(0).toUpperCase() || "C";

  if (letter === "R") {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className={className}
        style={style}
      >
        <path d="M6.5 19.5V5.2c0-.4.3-.7.7-.7h6.1c2.7 0 4.6 1.6 4.6 4.1 0 2.4-1.8 4-4.5 4.1H9.8" />
        <path d="M13.2 12.8 18 19.5" />
        <circle cx="6.5" cy="19.5" r="0.6" fill="currentColor" stroke="none" />
      </svg>
    );
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex items-center justify-center font-bold leading-none select-none",
        className
      )}
      style={{
        fontFamily: "'Outfit', 'Inter', sans-serif",
        fontSize: Math.round(size * 0.88),
        lineHeight: 1,
        ...style,
      }}
    >
      {letter}
    </span>
  );
}

export function ProfileApertureIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("w-[19px] h-[19px] transition-colors duration-200", className)}
    >
      <g className="origin-center transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/blade:scale-[0.88] group-hover/blade:rotate-90">
        <path d="M4 8.5V5.5A1.5 1.5 0 0 1 5.5 4H8.5" />
        <path d="M15.5 4H18.5A1.5 1.5 0 0 1 20 5.5V8.5" />
        <path d="M20 15.5V18.5A1.5 1.5 0 0 1 18.5 20H15.5" />
        <path d="M8.5 20H5.5A1.5 1.5 0 0 1 4 18.5V15.5" />
      </g>
      <g className="origin-center transition-transform duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/blade:scale-[1.12]">
        <circle cx="12" cy="10" r="2.6" />
        <path d="M8.2 16.6c.9-1.7 2.2-2.5 3.8-2.5s2.9.8 3.8 2.5" />
      </g>
    </svg>
  );
}

export function VernierFadersIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.55}
      strokeLinecap="round"
      aria-hidden="true"
      className={cn("w-[19px] h-[19px] transition-colors duration-200", className)}
    >
      <line x1="4" y1="7" x2="20" y2="7" strokeOpacity={0.38} />
      <line x1="4" y1="12" x2="20" y2="12" strokeOpacity={0.38} />
      <line x1="4" y1="17" x2="20" y2="17" strokeOpacity={0.38} />
      <circle
        cx="9"
        cy="7"
        r="2.1"
        fill="#0A0B0F"
        stroke="currentColor"
        strokeWidth={1.6}
        className="transition-transform duration-[440ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/blade:translate-x-[6px]"
      />
      <circle
        cx="15.5"
        cy="12"
        r="2.1"
        fill="#0A0B0F"
        stroke="currentColor"
        strokeWidth={1.6}
        className="transition-transform duration-[440ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/blade:-translate-x-[6px]"
      />
      <circle
        cx="10.5"
        cy="17"
        r="2.1"
        fill="#0A0B0F"
        stroke="currentColor"
        strokeWidth={1.6}
        className="transition-transform duration-[440ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/blade:translate-x-[5px]"
      />
    </svg>
  );
}

export function CinemaPassIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.55}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn("w-[19px] h-[19px] transition-colors duration-200", className)}
    >
      <path
        d="M4.5 6.5h15a1.5 1.5 0 0 1 1.5 1.5v2.2a1.8 1.8 0 0 0 0 3.6V16a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16v-2.2a1.8 1.8 0 0 0 0-3.6V8a1.5 1.5 0 0 1 1.5-1.5Z"
        strokeOpacity={0.88}
      />
      <path
        d="M12 9.1 14.9 12 12 14.9 9.1 12 12 9.1Z"
        fill="currentColor"
        fillOpacity={0.22}
        style={{ transformOrigin: "12px 12px" }}
        className="transition-transform duration-[480ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover/blade:rotate-90 group-hover/blade:scale-[1.16]"
      />
    </svg>
  );
}

export function ThresholdArrowIcon({ className }: { className?: string }) {
  return (
    <svg
      width={14}
      height={14}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.65}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={cn(
        "transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]",
        className
      )}
    >
      <path d="M4 12h13" />
      <path d="m13 7 5 5-5 5" />
      <path d="M20 5v14" strokeOpacity={0.45} />
    </svg>
  );
}
