"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Compass,
  Bookmark,
  Search,
  Plus,
  Moon,
  Sun,
  UserRound,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import { useUser } from "@/lib/user-context";
import { CineasteLogo } from "@/components/ui/cineaste-logo";
import { BorderlessSearchVeil } from "./header-search-veil";
import { MagneticQuickAddDeck } from "./header-quick-add-deck";
import { LiquidGlassProfileDock } from "./header-profile-dock";
import {
  PROFILE_AURAS,
  loadStoredAura,
  saveStoredAura,
  type ProfileAura,
} from "./header-glass-shared";

export interface TopNavProps {
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenQuickAdd?: () => void;
}

type ActivePopover = "search" | "add" | "profile" | null;

/**
 * Cineaste Global Header
 * Minimal borderless floating navigation directly on canvas on EVERY page:
 * Left: Cineaste Logo + Discover + My Library
 * Right: Search + Add Title (+) + Theme Toggle (Dark/Light) + Profile Avatar/Icon
 * Powered by the 3 borderless smoked liquid-glass popovers.
 */
export function TopNav({}: TopNavProps) {
  const pathname = usePathname();
  const isDiscoverRoute = pathname.startsWith("/discover");
  const isDashboard = pathname === "/" || pathname === "/dashboard";
  const isMovieDetail = pathname.startsWith("/movie/") || pathname.startsWith("/tv/");
  const isFullBleed = isDashboard || isMovieDetail;
  const isLibraryRoute =
    pathname.startsWith("/library") ||
    pathname.startsWith("/watchlist") ||
    pathname === "/watched" ||
    pathname === "/favorites" ||
    pathname === "/collections";

  const { resolvedTheme, setTheme } = useTheme();
  const { user, isAuthenticated } = useUser();

  const [scrolled, setScrolled] = React.useState(false);
  const [activePopover, setActivePopover] = React.useState<ActivePopover>(null);
  const [aura, setAura] = React.useState<ProfileAura>(PROFILE_AURAS[0]);
  const [avatarError, setAvatarError] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  React.useEffect(() => {
    setAura(loadStoredAura());
  }, []);

  React.useEffect(() => {
    setAvatarError(false);
  }, [user.avatar_url]);

  React.useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Close open header glass popover on route change
  React.useEffect(() => {
    setActivePopover(null);
  }, [pathname]);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 2200);
  }, []);

  React.useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  // Wire global custom events & Cmd/Ctrl+K shortcut straight to the new glass popovers
  React.useEffect(() => {
    const onOpenPalette = () => setActivePopover("search");
    const onOpenQuickAdd = () => setActivePopover("add");
    const onGlobalKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== "k") return;
      const active = document.activeElement;
      const insideGlass = Boolean(
        active?.closest('[data-testid="quick-add-dialog"], [data-testid="header-search-veil"]')
      );
      const isTypingElsewhere =
        !insideGlass &&
        active instanceof HTMLElement &&
        (active.tagName === "INPUT" ||
          active.tagName === "TEXTAREA" ||
          active.tagName === "SELECT" ||
          active.isContentEditable);
      if (isTypingElsewhere) return;

      e.preventDefault();
      if (e.shiftKey) {
        setActivePopover((p) => (p === "search" ? null : "search"));
      } else {
        setActivePopover((p) => (p === "add" ? null : "add"));
      }
    };

    window.addEventListener("open-command-palette", onOpenPalette);
    window.addEventListener("open-quick-add", onOpenQuickAdd);
    window.addEventListener("keydown", onGlobalKey);
    return () => {
      window.removeEventListener("open-command-palette", onOpenPalette);
      window.removeEventListener("open-quick-add", onOpenQuickAdd);
      window.removeEventListener("keydown", onGlobalKey);
    };
  }, []);

  const isLightMode = resolvedTheme === "light";
  const handleThemeToggle = () => {
    setTheme(isLightMode ? "dark" : "light");
  };

  const handleChangeAura = React.useCallback(
    (next: ProfileAura) => {
      setAura(next);
      saveStoredAura(next);
      showToast(`${next.label} aura`);
    },
    [showToast]
  );

  const navItems = [
    {
      label: "Discover",
      href: "/discover",
      active: isDiscoverRoute,
      icon: Compass,
    },
    {
      label: "My Library",
      href: "/library",
      active: isLibraryRoute,
      icon: Bookmark,
    },
  ];

  const heroReadabilityClass =
    isFullBleed && !scrolled
      ? isLightMode
        ? "drop-shadow-[0_1px_2px_rgba(255,255,255,0.75)]"
        : "drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
      : "";

  const baseIdleColor = isLightMode
    ? "text-foreground/85 hover:text-foreground"
    : "text-slate-300/85 hover:text-white";

  const iconButtonClass = (active: boolean) =>
    cn(
      "relative inline-flex items-center justify-center w-9 h-9 rounded-full border-0 transition-all duration-150 cursor-pointer shrink-0",
      heroReadabilityClass,
      active
        ? isLightMode
          ? "bg-foreground text-background"
          : "bg-white text-[#020617] shadow-[0_0_20px_rgba(147,197,253,0.35)]"
        : isLightMode
          ? "text-foreground/85 hover:bg-foreground/[0.08] hover:text-foreground"
          : "text-slate-200/85 hover:bg-blue-500/15 hover:text-white"
    );

  const showAvatarImg = Boolean(isAuthenticated && user.avatar_url && !avatarError);

  return (
    <>
      <header
        className={cn(
          "sticky top-0 z-40 h-16 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10 select-none border-0 transition-all duration-200",
          scrolled
            ? isLightMode
              ? "pointer-events-auto bg-[#F7F7F4]/95 backdrop-blur-xl shadow-[0_1px_0_rgba(20,24,28,0.08),0_8px_24px_-12px_rgba(20,24,28,0.12)]"
              : "pointer-events-auto bg-[#10120F]/90 backdrop-blur-2xl shadow-[0_1px_0_rgba(48,55,47,0.85),0_10px_28px_-14px_rgba(0,0,0,0.85)]"
            : isFullBleed
              ? isLightMode
                ? "pointer-events-none bg-gradient-to-b from-[#F7F7F4]/75 via-[#F7F7F4]/35 to-transparent"
                : "pointer-events-none bg-gradient-to-b from-[#10120F]/85 via-[#10120F]/40 to-transparent"
              : isLightMode
                ? "pointer-events-auto bg-[#F7F7F4]/95 backdrop-blur-md"
                : "pointer-events-auto bg-[#10120F]/85 backdrop-blur-2xl"
        )}
      >
        {/* Left Cluster: Logo + Discover & My Library */}
        <div className="flex items-center gap-4 sm:gap-7 lg:gap-8 shrink-0 pointer-events-auto bg-transparent border-0">
          <Link
            href="/dashboard"
            aria-label="Cineaste Home"
            className={cn(
              "group/brand inline-flex items-center min-h-[44px] py-1 px-0 bg-transparent border-0 rounded-none cursor-pointer transition-colors duration-150 shrink-0",
              heroReadabilityClass
            )}
          >
            <CineasteLogo
              size={20}
              showWordmark={true}
              themeMode="auto"
              className="group-hover/brand:text-primary transition-colors duration-150"
            />
          </Link>

          <nav
            aria-label="Main Navigation"
            className="hidden md:flex items-center gap-5 lg:gap-6 bg-transparent border-0"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-label={item.label}
                  aria-current={item.active ? "page" : undefined}
                  className={cn(
                    "relative inline-flex items-center gap-2 min-h-[44px] py-2 px-0 bg-transparent hover:bg-transparent border-0 rounded-none text-[13.5px] font-medium tracking-[-0.01em] whitespace-nowrap transition-colors duration-150",
                    heroReadabilityClass,
                    item.active ? "text-primary" : baseIdleColor
                  )}
                >
                  <Icon
                    className="w-[19px] h-[19px] shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>{item.label}</span>
                  {item.active && (
                    <span
                      aria-hidden="true"
                      className="cineaste-nav-active-bar pointer-events-none absolute bottom-1.5 inset-x-0 h-[1.5px] rounded-full bg-primary"
                    />
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Center Spacer */}
        <div className="flex-1" />

        {/* Right Utility Cluster — Shown consistently on EVERY page header */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 pointer-events-auto relative bg-transparent border-0">
          {/* 1. Search Veil */}
          <button
            type="button"
            data-testid="topnav-search-btn"
            onClick={() => setActivePopover((p) => (p === "search" ? null : "search"))}
            aria-label="Search movies and TV series"
            aria-expanded={activePopover === "search"}
            title="Search"
            className={iconButtonClass(activePopover === "search")}
          >
            <Search className="w-[17px] h-[17px]" strokeWidth={1.85} aria-hidden="true" />
          </button>

          {/* 2. Add Title (+) Magnetic 3D Deck */}
          <button
            type="button"
            data-testid="topnav-quick-add-btn"
            onClick={() => setActivePopover((p) => (p === "add" ? null : "add"))}
            aria-label="Add Title"
            aria-expanded={activePopover === "add"}
            title="Add Title"
            className={iconButtonClass(activePopover === "add")}
          >
            <Plus className="w-[19px] h-[19px]" strokeWidth={1.9} aria-hidden="true" />
          </button>

          {/* 3. Theme Toggle (Dark / Light) */}
          <button
            type="button"
            onClick={handleThemeToggle}
            aria-label={isLightMode ? "Switch to dark theme" : "Switch to light theme"}
            aria-pressed={isLightMode}
            title={isLightMode ? "Switch to dark theme" : "Switch to light theme"}
            data-testid="topnav-theme-btn"
            className={iconButtonClass(false)}
          >
            {isLightMode ? (
              <Sun className="w-[17px] h-[17px]" strokeWidth={1.8} aria-hidden="true" />
            ) : (
              <Moon className="w-[17px] h-[17px]" strokeWidth={1.8} aria-hidden="true" />
            )}
          </button>

          {/* 4. Profile Picture / Liquid-Glass Account Studio */}
          <button
            type="button"
            data-testid="topnav-profile-btn"
            onClick={() => setActivePopover((p) => (p === "profile" ? null : "profile"))}
            aria-label="Profile"
            aria-expanded={activePopover === "profile"}
            title={isAuthenticated ? user.display_name : "Profile"}
            className={cn(
              iconButtonClass(activePopover === "profile"),
              showAvatarImg && "p-0 overflow-hidden"
            )}
            style={
              showAvatarImg
                ? {
                    boxShadow:
                      activePopover === "profile"
                        ? `0 0 0 2px ${aura.dot}, 0 0 14px ${aura.c1}`
                        : "0 0 0 1.5px rgba(255,255,255,0.22)",
                  }
                : undefined
            }
          >
            {showAvatarImg ? (
              <img
                src={user.avatar_url}
                alt={user.display_name}
                onError={() => setAvatarError(true)}
                className="w-7 h-7 rounded-full object-cover"
              />
            ) : (
              <UserRound className="w-[17px] h-[17px]" strokeWidth={1.85} aria-hidden="true" />
            )}
          </button>
        </div>
      </header>

      {/* 3 Borderless Smoked Liquid-Glass Header Popovers */}
      <BorderlessSearchVeil
        isOpen={activePopover === "search"}
        onClose={() => setActivePopover(null)}
        onToast={showToast}
      />

      <MagneticQuickAddDeck
        isOpen={activePopover === "add"}
        onClose={() => setActivePopover(null)}
        onToast={showToast}
      />

      <LiquidGlassProfileDock
        isOpen={activePopover === "profile"}
        onClose={() => setActivePopover(null)}
        aura={aura}
        onChangeAura={handleChangeAura}
        onToast={showToast}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-[60] rounded-full bg-[#0B1B3B] px-4 py-1.5 text-xs font-bold text-sky-100 shadow-[0_14px_36px_-10px_rgba(0,0,0,0.92)] pointer-events-none"
        >
          {toast}
        </div>
      )}
    </>
  );
}
