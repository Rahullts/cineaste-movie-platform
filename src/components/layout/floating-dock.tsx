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
 * Cineaste Floating Navigation — Icon-Only Circular Cinema Dock
 * Exact four destinations: Dashboard, Discover, My Library, Settings.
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
      p === "/collections",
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
        "md:hidden fixed left-1/2 -translate-x-1/2 z-40 select-none pointer-events-auto flex items-center gap-2 px-2.5 py-1.5 rounded-full backdrop-blur-2xl",
        isLight
          ? "bg-white/90 border border-[#E2E5EE] shadow-[0_14px_38px_-6px_rgba(10,11,15,0.16)]"
          : "bg-[#101118]/90 border border-[#1E1F2A] shadow-[0_16px_44px_rgba(0,0,0,0.75)]"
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
              "group relative h-11 w-11 rounded-full grid place-items-center transition-all duration-200 active:scale-95 cursor-pointer",
              isActive
                ? "bg-primary/15 text-primary shadow-sm"
                : isLight
                  ? "text-muted-foreground hover:bg-secondary hover:text-foreground"
                  : "text-muted-foreground hover:bg-white/10 hover:text-foreground"
            )}
          >
            <Icon size={19} className="shrink-0 transition-transform group-hover:scale-110" />

            {isActive && (
              <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary" />
            )}
          </Link>
        );
      })}
    </nav>
  );
}
