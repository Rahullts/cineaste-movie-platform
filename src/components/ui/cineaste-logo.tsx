"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface CineasteLogoProps extends React.SVGProps<SVGSVGElement> {
  size?: number | string;
  className?: string;
  showWordmark?: boolean;
  forceLightWordmark?: boolean;
  mode?: "horizontal" | "symbol" | "icon";
  themeMode?: "auto" | "dark" | "light";
  variant?: "primary" | "monochrome" | "emerald";
}

/**
 * Cineaste Brand Identity — "Aperture Frame"
 *
 * Original geometric cinema-frame emblem built from negative-space gate proportions:
 * 1. Primary horizontal logo (`mode="horizontal"` / `showWordmark`)
 * 2. Compact standalone symbol (`mode="symbol"`)
 * 3. Small application icon (`mode="icon"`)
 * 4. Adaptive Light & Dark + Monochrome + Emerald variations
 */
export function CineasteLogo({
  size = 26,
  className,
  showWordmark = false,
  forceLightWordmark = false,
  mode,
  themeMode = "auto",
  variant = "primary",
  ...props
}: CineasteLogoProps) {
  const numericSize = typeof size === "number" ? size : 26;
  const resolvedMode = mode || (showWordmark ? "horizontal" : "symbol");

  const accentFill =
    variant === "monochrome"
      ? "currentColor"
      : themeMode === "light"
        ? "#14965C"
        : "#35D18A";

  const frameClass =
    variant === "emerald"
      ? "text-[#35D18A]"
      : forceLightWordmark || themeMode === "dark"
        ? "text-[#E9E7DE]"
        : themeMode === "light"
          ? "text-[#111614]"
          : "text-foreground";

  const iconMark =
    resolvedMode === "icon" ? (
      <svg
        width={numericSize}
        height={numericSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="Cineaste Application Icon"
        {...props}
      >
        <rect
          x="1"
          y="1"
          width="30"
          height="30"
          rx="7"
          fill={themeMode === "light" ? "#F6F5F0" : "#101715"}
          stroke={themeMode === "light" ? "rgba(17,22,20,0.14)" : "rgba(233,231,222,0.14)"}
          strokeWidth="1"
        />
        {/* Outer Cinema Frame Gate */}
        <path
          d="M8.5 7H23.5V11H11.5V21H23.5V25H8.5L6.5 23V9L8.5 7Z"
          fill={themeMode === "light" ? "#111614" : "#E9E7DE"}
        />
        {/* Inner Aperture Focal Bar */}
        <path d="M14.5 13.75H25.5V16.9L23.9 18.25H14.5V13.75Z" fill={accentFill} />
      </svg>
    ) : (
      <svg
        width={numericSize}
        height={numericSize}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 transition-transform duration-200 group-hover:translate-x-[1px]"
        aria-label="Cineaste Aperture Symbol"
        {...props}
      >
        {/* Chamfered Cinema Projection Gate with negative-space center channel */}
        <path
          d="M6.5 4.5H24.5V9.25H9.2V22.75H24.5V27.5H6.5L3 24V8L6.5 4.5Z"
          fill="currentColor"
        />
        {/* Widescreen Memory Plate */}
        <path
          d="M14 13.25H29V16.85L26.75 18.75H14V13.25Z"
          fill={accentFill}
          fillOpacity={variant === "monochrome" ? 0.72 : 1}
        />
      </svg>
    );

  return (
    <span
      className={cn(
        "inline-flex items-center gap-2.5 shrink-0 select-none",
        frameClass,
        className
      )}
    >
      {iconMark}

      {(resolvedMode === "horizontal" || showWordmark) && (
        <span
          aria-label="CINEASTE"
          className="font-heading font-semibold text-[15px] tracking-[0.24em] uppercase leading-none text-current"
        >
          CINEASTE
        </span>
      )}
    </span>
  );
}

export function CineasteSymbol(props: Omit<CineasteLogoProps, "mode" | "showWordmark">) {
  return <CineasteLogo {...props} mode="symbol" showWordmark={false} />;
}

export function CineasteAppIcon(props: Omit<CineasteLogoProps, "mode" | "showWordmark">) {
  return <CineasteLogo {...props} mode="icon" showWordmark={false} />;
}
