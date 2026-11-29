"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CinematicDashboardIcon,
  CinematicDiscoverIcon,
  CinematicLibraryIcon,
  CinematicSettingsIcon,
} from "@/components/icons/cinematic-icons";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";

interface NavButtonItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string; size?: number | string }>;
  matcher: (pathname: string) => boolean;
}

/**
 * Cineaste Floating Navigation — Dark Borderless Circular Cinema Dock
 * Uses cohesive custom cinema line-icons matching the header aesthetic.
 */
const NAV_BUTTONS: NavButtonItem[] = [
  {
    to: "/dashboard",
    label: "Dashboard",
    icon: CinematicDashboardIcon,
    matcher: (p) => p === "/dashboard" || p === "/",
  },
  {
    to: "/discover",
    label: "Discover",
    icon: CinematicDiscoverIcon,
    matcher: (p) => p.startsWith("/discover"),
  },
  {
    to: "/library",
    label: "My Library",
    icon: CinematicLibraryIcon,
    matcher: (p) =>
      p.startsWith("/library") ||
      p.startsWith("/watchlist") ||
      p === "/watched" ||
      p === "/favorites" ||
      p === "/collections" ||
      p === "/timeline" ||
      p === "/import" ||
      p.startsWith("/activity"),
  },
  {
    to: "/settings",
    label: "Settings",
    icon: CinematicSettingsIcon,
    matcher: (p) =>
      p.startsWith("/settings") ||
      p.startsWith("/profile") ||
      p.startsWith("/billing") ||
      p.startsWith("/admin"),
  },
];

export function FloatingDock() {
  const pathname = usePathname();
  const { resolvedTheme } = useTheme();
  const isLight = resolvedTheme === "light";

  return (
    <nav
      aria-label="Mobile Navigation"
      style={{ bottom: "calc(0.85rem + env(safe-area-inset-bottom, 0px))" }}
      className={cn(
        "md:hidden fixed left-1/2 -translate-x-1/2 z-40 select-none pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-full backdrop-blur-xl border",
        isLight
          ? "bg-white/95 border-black/10 shadow-[0_12px_36px_rgba(0,0,0,0.12)]"
          : "bg-[#101715]/95 border-[rgba(233,231,222,0.09)] shadow-[0_16px_44px_rgba(0,0,0,0.72)]"
      )}
    >
      {NAV_BUTTONS.map((item) => {
        const Icon = item.icon;
        const isActive = item.matcher(pathname);

        return (
          <Link
            key={item.label}
            href={item.to}
            aria-label={item.label}
            aria-current={isActive ? "page" : undefined}
            data-active={isActive ? "true" : "false"}
            className={cn(
              "group relative h-11 w-11 rounded-full grid place-items-center transition-colors duration-200 active:scale-95 cursor-pointer",
              isLight
                ? isActive
                  ? "bg-[#14965C]/12 text-[#14965C]"
                  : "text-slate-700 hover:bg-slate-100 hover:text-slate-950"
                : isActive
                  ? "bg-[#171F1C] text-[#35D18A]"
                  : "text-[#A6B2A8] hover:bg-[#171F1C]/70 hover:text-[#E9E7DE]"
            )}
          >
            <Icon size={18} className="shrink-0 transition-colors" />

            {isActive && (
              <span
                className={cn(
                  "absolute bottom-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full",
                  isLight ? "bg-[#14965C]" : "bg-[#35D18A]"
                )}
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
