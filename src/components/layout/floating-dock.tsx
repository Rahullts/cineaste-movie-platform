"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home } from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import { CinematicLibraryIcon } from "@/components/icons/cinematic-icons";

/**
 * Mobile / Compact Floating Bottom Navigation (< md breakpoints).
 * Strictly 2 primary destinations matching the top navigation:
 * - Home (/dashboard) — integrated Search remains in the header
 * - Library (/library) — Watchlist, Watched, Favorites, Diary & Collections
 */
export function FloatingDock() {
  const pathname = usePathname() || "";
  const { resolvedTheme } = useTheme();
  const isLightMode = resolvedTheme === "light";

  const isHomeActive = pathname === "/" || pathname === "/dashboard";
  const isLibraryActive =
    pathname.startsWith("/library") ||
    pathname.startsWith("/watchlist") ||
    pathname === "/watched" ||
    pathname === "/favorites" ||
    pathname === "/collections";

  const navItems = [
    {
      label: "Home",
      href: "/dashboard",
      active: isHomeActive,
      renderIcon: () => <Home className="w-[18px] h-[18px]" strokeWidth={1.9} aria-hidden="true" />,
    },
    {
      label: "Library",
      href: "/library",
      active: isLibraryActive,
      renderIcon: () => <CinematicLibraryIcon size={18} />,
    },
  ];

  const floatSurfaceClass = isLightMode
    ? "bg-white/95 text-foreground/80 hover:text-foreground shadow-[0_10px_24px_-8px_rgba(17,19,22,0.16)]"
    : "bg-[#15181D]/95 text-foreground/85 hover:text-foreground shadow-[0_12px_28px_-8px_rgba(0,0,0,0.55)]";

  return (
    <div
      className={cn(
        "md:hidden fixed bottom-0 inset-x-0 z-40 backdrop-blur-xl transition-colors duration-200 px-3 pt-2 pb-[max(0.6rem,env(safe-area-inset-bottom))]",
        isLightMode
          ? "bg-[#F6F6F4]/95 shadow-[0_-1px_0_rgba(17,19,22,0.08),0_-10px_24px_-12px_rgba(17,19,22,0.10)]"
          : "bg-[#0E1013]/95 backdrop-blur-2xl saturate-150 shadow-[0_-1px_0_rgba(255,255,255,0.08),0_-12px_28px_-12px_rgba(0,0,0,0.65)]"
      )}
    >
      <nav
        aria-label="Mobile Navigation"
        className="mx-auto max-w-xs flex items-center justify-around gap-2.5"
      >
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            aria-label={item.label}
            aria-current={item.active ? "page" : undefined}
            title={item.label}
            className={cn(
              "relative flex-1 min-w-0 min-h-[44px] flex items-center justify-center gap-2 px-4 py-2 rounded-full transition-all duration-200 active:scale-95",
              item.active
                ? "bg-primary text-primary-foreground shadow-[0_6px_18px_-6px_rgba(0,0,0,0.45)]"
                : floatSurfaceClass
            )}
          >
            {item.renderIcon()}
            <span className="text-[12px] font-semibold leading-none tracking-[0.01em] truncate">
              {item.label}
            </span>
          </Link>
        ))}
      </nav>
    </div>
  );
}
