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
    : "bg-[#101118]/90 text-foreground/90 hover:text-foreground border border-white/10 shadow-[0_14px_32px_-6px_rgba(0,0,0,0.75)]";

  return (
    <div className="md:hidden fixed bottom-4 inset-x-0 z-40 flex justify-center px-3 pointer-events-none">
      <nav
        aria-label="Mobile Navigation"
        className="pointer-events-auto flex items-center gap-4"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-label={item.label}
              aria-current={item.active ? "page" : undefined}
              title={item.label}
              className={cn(
                "relative flex items-center justify-center w-12 h-12 rounded-full backdrop-blur-xl transition-all duration-200 active:scale-90",
                item.active
                  ? "bg-primary text-primary-foreground shadow-[0_8px_22px_-4px_rgba(0,214,100,0.45)]"
                  : floatSurfaceClass
              )}
            >
              <Icon size={20} />
              {item.active && (
                <span
                  aria-hidden="true"
                  className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary"
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
