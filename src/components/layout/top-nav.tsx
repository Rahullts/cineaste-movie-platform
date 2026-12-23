"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Compass,
  Bookmark,
  Search,
  Plus,
  Moon,
  Sun,
  UserRound,
  Settings,
  CreditCard,
  LogOut,
  LogIn,
  UserPlus,
  ShieldCheck,
  X,
} from "lucide-react";
import {
  CinematicVoiceWaveIcon,
  CinematicAiMoodIcon,
} from "@/components/icons/cinematic-icons";
import { cn } from "@/lib/utils";
import { useTheme } from "@/lib/theme-context";
import { useUser } from "@/lib/user-context";
import { useVoiceSearch } from "@/lib/use-voice-search";
import { CineasteLogo } from "@/components/ui/cineaste-logo";

export interface TopNavProps {
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenQuickAdd?: () => void;
}

/**
 * Cineaste Global Header
 * Minimal borderless floating navigation directly on canvas:
 * Left: Cineaste Logo + Discover + My Library
 * Right: Search + Quick Add + Theme Toggle (Dark/Light) + Profile Dropdown
 */
export function TopNav({
  onOpenQuickAdd,
}: TopNavProps) {
  const router = useRouter();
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
  const canOpenSpotlightSearch = isDashboard;

  const { resolvedTheme, setTheme } = useTheme();
  const { user, isAdmin, isAuthenticated, signOut, openAuthModal } = useUser();

  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 4);
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isLightMode = resolvedTheme === "light";

  // Floating Search Popover states
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [isAiMode, setIsAiMode] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");
  const searchContainerRef = React.useRef<HTMLDivElement>(null);

  // Profile Dropdown Popover (Native Popover API + Fallback)
  const profilePopoverId = React.useId();
  const profilePopoverRef = React.useRef<HTMLDivElement>(null);
  const accountMenuRef = React.useRef<HTMLDivElement>(null);
  const [hasPopoverSupport, setHasPopoverSupport] = React.useState(true);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = React.useState(false);

  React.useEffect(() => {
    const supported =
      typeof HTMLElement !== "undefined" &&
      Object.hasOwn(HTMLElement.prototype, "popover");
    setHasPopoverSupport(supported);
  }, []);

  // Sync React state with native top-layer toggle event
  React.useEffect(() => {
    const popoverEl = profilePopoverRef.current;
    if (!popoverEl) return;

    const handleToggle = (e: Event) => {
      const toggleEvt = e as ToggleEvent;
      if (toggleEvt && typeof toggleEvt.newState === "string") {
        setIsAccountMenuOpen(toggleEvt.newState === "open");
      } else {
        setIsAccountMenuOpen(popoverEl.matches(":popover-open"));
      }
    };

    popoverEl.addEventListener("toggle", handleToggle);
    return () => popoverEl.removeEventListener("toggle", handleToggle);
  }, []);

  const closeProfileMenu = React.useCallback(() => {
    const el = profilePopoverRef.current;
    if (el && hasPopoverSupport) {
      try {
        if (el.matches(":popover-open")) {
          el.hidePopover();
        }
      } catch {
        // ignore if already hidden
      }
    }
    setIsAccountMenuOpen(false);
  }, [hasPopoverSupport]);

  // Outside click / Escape handlers for Search popover (and Profile fallback on legacy browsers)
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(target)
      ) {
        setIsSearchOpen(false);
      }
      if (
        !hasPopoverSupport &&
        accountMenuRef.current &&
        !accountMenuRef.current.contains(target)
      ) {
        setIsAccountMenuOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsSearchOpen(false);
        if (!hasPopoverSupport) {
          setIsAccountMenuOpen(false);
        }
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [hasPopoverSupport]);

  // Close open header popovers on navigation
  React.useEffect(() => {
    setIsSearchOpen(false);
    closeProfileMenu();
  }, [pathname, closeProfileMenu]);

  const handleQuickAddClick = () => {
    setIsSearchOpen(false);
    closeProfileMenu();
    if (onOpenQuickAdd) {
      onOpenQuickAdd();
    } else {
      window.dispatchEvent(new Event("open-quick-add"));
    }
  };

  const handleThemeToggle = () => {
    setTheme(isLightMode ? "dark" : "light");
  };

  const executeSearch = React.useCallback(
    (query: string, ai: boolean) => {
      const trimmed = query.trim();
      if (!trimmed) return;

      if (isDashboard) {
        window.dispatchEvent(
          new CustomEvent("dashboard-search", {
            detail: { query: trimmed, aiMode: ai },
          })
        );
      } else {
        router.push(`/discover?q=${encodeURIComponent(trimmed)}${ai ? "&ai=1" : ""}`);
      }
      setIsSearchOpen(false);
    },
    [isDashboard, router]
  );

  const {
    isListening: isListeningVoice,
    voiceError,
    voiceStatusText,
    toggleVoice: handleVoiceToggle,
    clearVoiceFeedback,
  } = useVoiceSearch({
    onTranscript: (text) => {
      setSearchQuery(text);
    },
    onFinalTranscript: (text) => {
      setSearchQuery(text);
      executeSearch(text, isAiMode);
    },
  });

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch(searchQuery, isAiMode);
  };

  const handleSearchBtnClick = () => {
    closeProfileMenu();
    if (!canOpenSpotlightSearch) {
      window.scrollTo({ top: 0, behavior: "smooth" });
      const discoverInput = document.querySelector<HTMLInputElement>(
        '[data-testid="discover-search-input"]'
      );
      discoverInput?.focus();
      return;
    }
    setIsSearchOpen((prev) => !prev);
  };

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

  // Soft readability whisper on full-bleed hero photography without containers, halos, or bars
  const heroReadabilityClass =
    isFullBleed && !scrolled
      ? isLightMode
        ? "drop-shadow-[0_1px_2px_rgba(255,255,255,0.75)]"
        : "drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]"
      : "";

  const baseIdleColor = isLightMode
    ? "text-foreground/85 hover:text-primary"
    : "text-[#F4F6F8]/90 hover:text-primary";

  const bareIconButtonClass = cn(
    "relative inline-flex items-center justify-center min-w-[44px] min-h-[44px] w-11 h-11 p-0 bg-transparent hover:bg-transparent active:bg-transparent border-0 rounded-none transition-colors duration-150 cursor-pointer shrink-0",
    heroReadabilityClass
  );

  const dropdownRowClass =
    "w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-foreground/90 hover:text-primary bg-transparent hover:bg-transparent border-0 rounded-none transition-colors duration-150 cursor-pointer";

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10 select-none border-0 transition-all duration-200",
        scrolled
          ? isLightMode
            ? "pointer-events-auto bg-[#F7F7F4]/95 backdrop-blur-xl shadow-[0_1px_0_rgba(20,24,28,0.08),0_8px_24px_-12px_rgba(20,24,28,0.12)]"
            : "pointer-events-auto bg-[#0E1013]/95 backdrop-blur-2xl saturate-150 shadow-[0_1px_0_rgba(255,255,255,0.08),0_8px_24px_-12px_rgba(5,8,12,0.55)]"
          : isFullBleed
            ? isLightMode
              ? "pointer-events-none bg-gradient-to-b from-[#F7F7F4]/75 via-[#F7F7F4]/35 to-transparent"
              : "pointer-events-none bg-gradient-to-b from-[#0E1013]/70 via-[#0E1013]/25 to-transparent"
            : isLightMode
              ? "pointer-events-auto bg-[#F7F7F4]/95 backdrop-blur-md"
              : "pointer-events-auto bg-[#0E1013]/95 backdrop-blur-xl"
      )}
    >
      {/* Left Cluster: Bare Floating Logo + Discover & My Library */}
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

      {/* Right Utility Cluster: Search, Quick Add, Theme Toggle, Profile */}
      <div className="flex items-center gap-0.5 sm:gap-1.5 lg:gap-2 shrink-0 pointer-events-auto relative bg-transparent border-0">
        {/* 1. Search (Dashboard only; Discover & Library use dedicated headerless UX) */}
        {isDashboard && (
        <div className="relative shrink-0 bg-transparent" ref={searchContainerRef}>
          <button
            type="button"
            onClick={handleSearchBtnClick}
            aria-label="Search movies"
            aria-expanded={canOpenSpotlightSearch ? isSearchOpen : undefined}
            title="Search"
            className={cn(
              bareIconButtonClass,
              isSearchOpen ? "text-primary" : baseIdleColor
            )}
          >
            <Search
              className="w-5 h-5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {/* Compact Search Popover */}
          {canOpenSpotlightSearch && isSearchOpen && (
            <div className="fixed top-[4.25rem] right-3 sm:absolute sm:top-full sm:mt-2 sm:right-0 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="w-[min(22rem,calc(100dvw-1.5rem))] sm:w-[440px] p-2.5 rounded-2xl bg-popover text-popover-foreground border-0 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.72)]">
                <form
                  onSubmit={handleSearchSubmit}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-elevated transition-colors"
                >
                  <Search
                    className="w-4 h-4 text-primary shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    autoFocus
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      clearVoiceFeedback();
                    }}
                    placeholder={
                      isAiMode
                        ? "AI Mood (e.g. cozy rainy noir)..."
                        : "Search films, directors, keywords..."
                    }
                    className="flex-1 min-w-0 bg-transparent text-xs sm:text-sm text-foreground placeholder:text-muted-foreground outline-none border-0 focus:outline-none focus:ring-0 focus-visible:outline-none"
                  />

                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      aria-label="Clear search query"
                      className="p-1 text-muted-foreground hover:text-foreground cursor-pointer transition-colors duration-150"
                    >
                      <X className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setIsAiMode((prev) => !prev)}
                    aria-pressed={isAiMode}
                    title={isAiMode ? "AI Mood active" : "Toggle AI Mood"}
                    className={cn(
                      "h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition-colors duration-150 cursor-pointer shrink-0",
                      isAiMode
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:text-primary"
                    )}
                  >
                    <CinematicAiMoodIcon size={14} />
                    <span className="hidden sm:inline">AI</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleVoiceToggle}
                    aria-label={isListeningVoice ? "Stop voice search" : "Voice search"}
                    title={
                      isListeningVoice
                        ? "Stop listening"
                        : "Voice search mode (Speak query)"
                    }
                    className={cn(
                      "p-1.5 transition-colors duration-150 cursor-pointer shrink-0",
                      isListeningVoice
                        ? "text-rose-500 animate-pulse"
                        : "text-muted-foreground hover:text-primary"
                    )}
                  >
                    <CinematicVoiceWaveIcon size={16} />
                  </button>

                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(false)}
                    aria-label="Close search"
                    className="p-1 text-muted-foreground hover:text-foreground cursor-pointer transition-colors duration-150"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </form>

                {(voiceError || voiceStatusText) && (
                  <div
                    role="status"
                    className={cn(
                      "mt-2 px-3 py-1.5 text-xs rounded-xl flex items-center justify-between gap-2 animate-fadeIn",
                      voiceError
                        ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                        : "bg-primary/15 text-primary"
                    )}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          "w-1.5 h-1.5 rounded-full shrink-0",
                          voiceError
                            ? "bg-rose-500"
                            : isListeningVoice
                              ? "bg-primary animate-ping"
                              : "bg-primary"
                        )}
                      />
                      <span className="truncate">{voiceError || voiceStatusText}</span>
                    </div>
                    <button
                      type="button"
                      onClick={clearVoiceFeedback}
                      aria-label="Dismiss voice status"
                      className="opacity-70 hover:opacity-100 cursor-pointer shrink-0"
                    >
                      <X className="w-3 h-3" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
        )}

        {/* 2. Quick Add */}
        <button
          type="button"
          onClick={handleQuickAddClick}
          aria-label="Quick Add Movie"
          title="Quick Add"
          className={cn(bareIconButtonClass, baseIdleColor)}
        >
          <Plus className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
        </button>

        {/* 3. Theme Toggle (Dark/Light) */}
        <button
          type="button"
          onClick={handleThemeToggle}
          aria-label={isLightMode ? "Switch to dark theme" : "Switch to light theme"}
          aria-pressed={isLightMode}
          title={isLightMode ? "Switch to dark theme" : "Switch to light theme"}
          data-testid="topnav-theme-btn"
          className={cn(bareIconButtonClass, baseIdleColor)}
        >
          {isLightMode ? (
            <Sun className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          ) : (
            <Moon className="w-5 h-5" strokeWidth={1.75} aria-hidden="true" />
          )}
        </button>

        {/* 4. Profile & Floating Dropdown */}
        <div className="relative shrink-0 bg-transparent" ref={accountMenuRef}>
          <button
            type="button"
            data-testid="topnav-profile-btn"
            popoverTarget={profilePopoverId}
            popoverTargetAction="toggle"
            onClick={() => {
              setIsSearchOpen(false);
              if (!hasPopoverSupport) {
                setIsAccountMenuOpen((prev) => !prev);
              }
            }}
            aria-label="Profile"
            aria-expanded={isAccountMenuOpen}
            title="Profile"
            className={cn(
              bareIconButtonClass,
              isAccountMenuOpen ? "text-primary" : baseIdleColor
            )}
          >
            <UserRound
              className="w-5 h-5"
              strokeWidth={1.75}
              aria-hidden="true"
            />
          </button>

          {/* Clean Floating Dropdown (Placed immediately after trigger) */}
          <div
            ref={profilePopoverRef}
            id={profilePopoverId}
            popover="auto"
            aria-label="Profile Navigation"
            data-testid={
              isAuthenticated ? "profile-account-menu" : "guest-account-panel"
            }
            className={cn(
              "cineaste-anchored-popover w-56 rounded-xl bg-popover text-popover-foreground border-0 shadow-[0_20px_52px_-12px_rgba(0,0,0,0.78)] py-2 px-1.5 z-50 text-xs",
              !hasPopoverSupport &&
                (isAccountMenuOpen
                  ? "fixed top-[4.25rem] right-3 sm:right-6 lg:right-10 block"
                  : "hidden")
            )}
          >
            {isAccountMenuOpen && (
              <div className="flex flex-col">
                {isAuthenticated ? (
                  <div className="px-3 pt-1 pb-2 min-w-0">
                    <p className="font-heading font-semibold text-[13px] text-foreground truncate">
                      {user.display_name}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                      @{user.handle}
                    </p>
                  </div>
                ) : (
                  <div className="px-3 pt-1 pb-2 min-w-0">
                    <p className="font-heading font-semibold text-[13px] text-foreground">
                      Cineaste Account
                    </p>
                    <p className="text-[11px] text-muted-foreground mt-0.5">
                      Local Vault Session
                    </p>
                  </div>
                )}

                <div
                  className="h-px bg-foreground/10 mx-2 mb-1"
                  aria-hidden="true"
                />

                <Link
                  href="/profile"
                  onClick={closeProfileMenu}
                  className={dropdownRowClass}
                >
                  <UserRound
                    className="w-4 h-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Personal Profile</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={closeProfileMenu}
                  className={dropdownRowClass}
                >
                  <Settings
                    className="w-4 h-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Settings</span>
                </Link>

                <Link
                  href="/billing"
                  onClick={closeProfileMenu}
                  className={dropdownRowClass}
                >
                  <CreditCard
                    className="w-4 h-4 shrink-0"
                    strokeWidth={1.75}
                    aria-hidden="true"
                  />
                  <span>Billing</span>
                </Link>

                {isAuthenticated && isAdmin && (
                  <Link
                    href="/admin"
                    onClick={closeProfileMenu}
                    className={cn(dropdownRowClass, "text-primary")}
                  >
                    <ShieldCheck
                      className="w-4 h-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Admin Console</span>
                  </Link>
                )}

                <div
                  className="h-px bg-foreground/10 mx-2 my-1"
                  aria-hidden="true"
                />

                {isAuthenticated ? (
                  <button
                    type="button"
                    data-testid="topnav-logout-btn"
                    onClick={() => {
                      closeProfileMenu();
                      signOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 text-left text-[13px] font-medium text-rose-500 hover:text-rose-400 bg-transparent hover:bg-transparent border-0 rounded-none transition-colors duration-150 cursor-pointer"
                  >
                    <LogOut
                      className="w-4 h-4 shrink-0"
                      strokeWidth={1.75}
                      aria-hidden="true"
                    />
                    <span>Logout</span>
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      data-testid="sidepanel-login-btn"
                      onClick={() => {
                        closeProfileMenu();
                        openAuthModal("signin");
                      }}
                      className={cn(dropdownRowClass, "text-primary")}
                    >
                      <LogIn
                        className="w-4 h-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Log In</span>
                    </button>

                    <button
                      type="button"
                      data-testid="sidepanel-signup-btn"
                      onClick={() => {
                        closeProfileMenu();
                        openAuthModal("signup");
                      }}
                      className={dropdownRowClass}
                    >
                      <UserPlus
                        className="w-4 h-4 shrink-0"
                        strokeWidth={1.75}
                        aria-hidden="true"
                      />
                      <span>Sign Up</span>
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
