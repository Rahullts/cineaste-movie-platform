"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import {
  CinematicDiscoverIcon,
  CinematicLibraryIcon,
  CinematicSettingsIcon,
} from "@/components/icons/cinematic-icons";

/**
 * Mobile / Compact Floating Bottom Icons (< md breakpoints).
 * Matches top navigation: strictly 3 destinations (Discover, My Library, Settings)
 * floating as individual separated circles — zero combined container bar or borders.
 */
export function FloatingDock() {
  const pathname = usePathname() || "";
  const { resolvedTheme } = useTheme();
  const isLightMode = resolvedTheme === "light";

  const isDiscoverActive =
    pathname.startsWith("/discover") || pathname.startsWith("/movie");
  const isLibraryActive = pathname.startsWith("/library");
  const isSettingsActive =
    pathname.startsWith("/settings") || pathname.startsWith("/preferences");

  const navItems = [
    {
      label: "Discover",
      href: "/discover",
      active: isDiscoverActive,
      icon: CinematicDiscoverIcon,
    },
    {
      label: "My Library",
      href: "/library",
      active: isLibraryActive,
      icon: CinematicLibraryIcon,
    },
    {
      label: "Settings",
      href: "/settings",
      active: isSettingsActive,
      icon: CinematicSettingsIcon,
    },
  ];

  const floatSurfaceClass = isLightMode
    ? "bg-white/90 text-foreground/85 hover:text-foreground border border-black/10 shadow-[0_12px_28px_-6px_rgba(10,11,15,0.18)]"
    : "bg-[#1D232A]/95 text-foreground/95 hover:text-foreground border border-white/10 shadow-[0_14px_32px_-6px_rgba(5,8,12,0.55)]";

  return (
    <div
      className={cn(
        "md:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl transition-colors duration-200 px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]",
        isLightMode
          ? "bg-[#F7F7F4]/95 shadow-[0_-1px_0_rgba(20,24,28,0.08),0_-10px_24px_-12px_rgba(20,24,28,0.12)]"
          : "bg-[#14181C]/95 backdrop-blur-2xl saturate-150 shadow-[0_-1px_0_rgba(255,255,255,0.10),0_-12px_28px_-12px_rgba(5,8,12,0.6)]"
      )}
    >
      <nav
        aria-label="Mobile Navigation"
        className="mx-auto max-w-sm flex items-center justify-around gap-2"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const shortLabel = item.label === "My Library" ? "Library" : item.label;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              title={item.label}
              className={cn(
                "relative flex-1 min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded-full transition-all duration-200 active:scale-95",
                item.active
                  ? "bg-primary text-primary-foreground shadow-[0_6px_18px_-4px_rgba(229,185,76,0.35)]"
                  : floatSurfaceClass
              )}
            >
              <Icon size={18} />
              <span className="text-[10px] font-semibold leading-none tracking-[0.01em] truncate max-w-full">
                {shortLabel}
              </span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
