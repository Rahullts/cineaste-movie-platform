"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Plus,
  Sun,
  Moon,
  Laptop,
  User,
  CreditCard,
  ShieldCheck,
  Settings,
  LogOut,
  LogIn,
  UserPlus,
  X,
  Check,
} from "lucide-react";
import {
  CinematicDiscoverIcon,
  CinematicLibraryIcon,
  CinematicSettingsIcon,
  CinematicSearchEmblem,
  CinematicVoiceWaveIcon,
  CinematicAiMoodIcon,
  CinematicQuickAddIcon,
  CinematicThemeMoonIcon,
  CinematicThemeSunIcon,
} from "@/components/icons/cinematic-icons";
import { cn } from "@/lib/utils";
import { useTheme, type Theme } from "@/lib/theme-context";
import { useUser, CINEASTE_PLANS } from "@/lib/user-context";
import { useVoiceSearch } from "@/lib/use-voice-search";
import { CineasteLogo } from "@/components/ui/cineaste-logo";

export interface TopNavProps {
  onOpenMobileMenu?: () => void;
  onOpenCommandPalette?: () => void;
  onOpenQuickAdd?: () => void;
}

/**
 * Cineaste Global Header
 * Individual floating borderless capsules:
 * Left: Cineaste Logo (Home) + Discover + My Library.
 * Right: Search + Quick Add + Theme + Settings + Profile (last).
 */
export function TopNav({
  onOpenMobileMenu,
  onOpenCommandPalette,
  onOpenQuickAdd,
}: TopNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isDiscoverRoute = pathname.startsWith("/discover");
  const isDashboard = pathname === "/" || pathname === "/dashboard";
  const isLibraryRoute =
    pathname.startsWith("/library") ||
    pathname.startsWith("/watchlist") ||
    pathname === "/watched" ||
    pathname === "/favorites" ||
    pathname === "/collections";
  const isSettingsRoute =
    pathname.startsWith("/settings") ||
    pathname.startsWith("/profile") ||
    pathname.startsWith("/billing") ||
    pathname.startsWith("/admin");
  const canOpenSpotlightSearch = !isDiscoverRoute;
  const { theme, resolvedTheme, setTheme } = useTheme();
  const { user, isAdmin, isAuthenticated, signOut, openAuthModal } = useUser();

  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener("scroll", handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const isLightMode = resolvedTheme === "light";

  // Floating tab search states
  const [isSearchOpen, setIsSearchOpen] = React.useState(false);
  const [isAiMode, setIsAiMode] = React.useState(false);
  const [searchQuery, setSearchQuery] = React.useState("");

  // Theme dropdown state
  const [isThemeMenuOpen, setIsThemeMenuOpen] = React.useState(false);
  const themeMenuRef = React.useRef<HTMLDivElement>(null);

  // Account dropdown & guest login side panel state
  const [isAccountMenuOpen, setIsAccountMenuOpen] = React.useState(false);
  const [isGuestLoginDrawerOpen, setIsGuestLoginDrawerOpen] = React.useState(false);
  const accountMenuRef = React.useRef<HTMLDivElement>(null);
  const searchContainerRef = React.useRef<HTMLDivElement>(null);

  // Close menus on outside click or Escape
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setIsAccountMenuOpen(false);
        setIsGuestLoginDrawerOpen(false);
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(target)) {
        setIsThemeMenuOpen(false);
      }
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(target)
      ) {
        setIsSearchOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsAccountMenuOpen(false);
        setIsGuestLoginDrawerOpen(false);
        setIsThemeMenuOpen(false);
        setIsSearchOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Close header spotlight search popover when switching routes
  React.useEffect(() => {
    setIsSearchOpen(false);
  }, [pathname]);

  // Handle Quick Add click
  const handleQuickAddClick = () => {
    if (onOpenQuickAdd) {
      onOpenQuickAdd();
    } else {
      window.dispatchEvent(new Event("open-quick-add"));
    }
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

  const planInfo = CINEASTE_PLANS[user.subscription.plan] || CINEASTE_PLANS.free;
  const userInitials = (user.display_name || user.email || "U")
    .slice(0, 1)
    .toUpperCase();

  // Individual floating capsules/circles — zero shared container box, zero borders
  const floatPillClass = isLightMode
    ? "bg-white/92 text-foreground backdrop-blur-xl shadow-[0_8px_24px_-6px_rgba(10,11,15,0.14)]"
    : "bg-[#101118]/92 text-foreground backdrop-blur-xl shadow-[0_10px_28px_-6px_rgba(0,0,0,0.72)]";

  const iconFloatClass = isLightMode
    ? "bg-white/92 text-foreground/80 hover:text-foreground hover:bg-white backdrop-blur-xl shadow-[0_8px_24px_-6px_rgba(10,11,15,0.14)]"
    : "bg-[#101118]/92 text-foreground/85 hover:text-foreground hover:bg-[#171923] backdrop-blur-xl shadow-[0_10px_28px_-6px_rgba(0,0,0,0.72)]";

  const navItems = [
    { label: "Discover", href: "/discover", active: isDiscoverRoute, icon: CinematicDiscoverIcon },
    { label: "My Library", href: "/library", active: isLibraryRoute, icon: CinematicLibraryIcon },
  ];

  const renderFloatingTag = (label: string) => (
    <span
      role="tooltip"
      className="pointer-events-none absolute top-full mt-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-popover text-popover-foreground border-0 text-[11px] font-semibold tracking-tight whitespace-nowrap shadow-[0_10px_24px_-6px_rgba(0,0,0,0.45)] opacity-0 translate-y-1 group-hover/nav:opacity-100 group-hover/nav:translate-y-0 group-focus-visible/nav:opacity-100 group-focus-visible/nav:translate-y-0 transition-all duration-150 z-50"
    >
      {label}
    </span>
  );

  const handleSearchBtnClick = () => {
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

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10 select-none pointer-events-none transition-all duration-200",
        scrolled &&
          (isLightMode
            ? "bg-[#F6F7FB]/82 backdrop-blur-xl"
            : "bg-[#0A0B0F]/82 backdrop-blur-xl")
      )}
    >
      {/* 1. Left Cluster: Independent Floating Brand Pill + Discover & My Library Circles */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 pointer-events-auto">
        <Link
          href="/dashboard"
          aria-label="Cineaste Home"
          className={cn(
            "shrink-0 h-10 px-3.5 rounded-full flex items-center group cursor-pointer border-0 transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98]",
            floatPillClass
          )}
        >
          <CineasteLogo
            size={21}
            showWordmark={true}
            themeMode={isLightMode ? "light" : "dark"}
          />
        </Link>

        <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-2 sm:gap-2.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "group/nav relative h-10 w-10 rounded-full grid place-items-center border-0 transition-all duration-200 active:scale-95",
                  item.active
                    ? "bg-primary text-primary-foreground shadow-[0_8px_22px_-4px_rgba(0,214,100,0.45)]"
                    : iconFloatClass
                )}
              >
                <Icon size={18} className="shrink-0" />
                {item.active && (
                  <span
                    aria-hidden="true"
                    className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary"
                  />
                )}
                {renderFloatingTag(item.label)}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Center Spacer */}
      <div className="flex-1" />

      {/* Right Utility Cluster: Individual Floating Circles (Search, Quick Add, Theme, Settings, Profile last) */}
      <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 relative pointer-events-auto">
        {/* 1. Bespoke Search Lens Circle */}
        <div className="relative" ref={searchContainerRef}>
          <button
            type="button"
            onClick={handleSearchBtnClick}
            aria-label="Search movies"
            aria-expanded={canOpenSpotlightSearch ? isSearchOpen : undefined}
            className={cn(
              "group/nav relative h-10 w-10 rounded-full grid place-items-center border-0 transition-all active:scale-95 cursor-pointer",
              isSearchOpen
                ? "bg-primary text-primary-foreground shadow-[0_8px_22px_-4px_rgba(0,214,100,0.45)]"
                : iconFloatClass
            )}
          >
            <CinematicSearchEmblem size={17} />
            {!isSearchOpen && renderFloatingTag("Search")}
          </button>

          {/* Compact Tab-like Search Popover */}
          {canOpenSpotlightSearch && isSearchOpen && (
            <div className="absolute top-12 right-0 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200">
              <div className="w-[330px] sm:w-[440px] p-2.5 rounded-2xl bg-popover text-popover-foreground border-0 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.72)] backdrop-blur-2xl">
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-elevated transition-colors"
                  >
                    <CinematicSearchEmblem size={17} className="text-primary shrink-0" />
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

                    {/* Clear Button */}
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        aria-label="Clear search query"
                        className="p-1 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {/* AI Mood Toggle */}
                    <button
                      type="button"
                      onClick={() => setIsAiMode((prev) => !prev)}
                      aria-pressed={isAiMode}
                      title={isAiMode ? "AI Mood active" : "Toggle AI Mood"}
                      className={cn(
                        "h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0",
                        isAiMode
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                      )}
                    >
                      <CinematicAiMoodIcon size={14} />
                      <span className="hidden sm:inline">AI</span>
                    </button>

                    {/* Voice Mode Button */}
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
                        "p-1.5 rounded-full transition-colors cursor-pointer shrink-0",
                        isListeningVoice
                          ? "bg-rose-500 text-white animate-pulse"
                          : "text-muted-foreground hover:text-foreground hover:bg-secondary"
                      )}
                    >
                      <CinematicVoiceWaveIcon size={16} />
                    </button>

                    {/* Close Tab Button */}
                    <button
                      type="button"
                      onClick={() => setIsSearchOpen(false)}
                      aria-label="Close search"
                      className="p-1 rounded-full text-muted-foreground hover:text-foreground hover:bg-secondary cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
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
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
        </div>

        {/* 2. Bespoke Quick Add Circle */}
        <button
          type="button"
          onClick={handleQuickAddClick}
          aria-label="Quick Add Movie"
          className={cn(
            "group/nav relative h-10 w-10 rounded-full grid place-items-center border-0 transition-all active:scale-95 cursor-pointer backdrop-blur-xl",
            isLightMode
              ? "bg-primary/15 text-primary hover:bg-primary hover:text-primary-foreground shadow-[0_8px_24px_-6px_rgba(10,11,15,0.12)]"
              : "bg-[#101118]/92 text-primary hover:bg-primary hover:text-primary-foreground shadow-[0_10px_28px_-6px_rgba(0,0,0,0.72)]"
          )}
        >
          <CinematicQuickAddIcon size={17} />
          {renderFloatingTag("Quick Add")}
        </button>

        {/* 3. Light/Dark/System Theme Circle */}
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setIsThemeMenuOpen((prev) => !prev)}
            aria-label={`Theme: ${theme}. Click to switch theme.`}
            aria-expanded={isThemeMenuOpen}
            className={cn(
              "group/nav relative h-10 w-10 rounded-full grid place-items-center border-0 transition-all active:scale-95 cursor-pointer",
              isThemeMenuOpen
                ? "bg-primary text-primary-foreground shadow-[0_8px_22px_-4px_rgba(0,214,100,0.45)]"
                : iconFloatClass
            )}
          >
            {theme === "light" ? (
              <CinematicThemeSunIcon size={17} className={isThemeMenuOpen ? "text-primary-foreground" : "text-primary"} />
            ) : theme === "dark" ? (
              <CinematicThemeMoonIcon size={17} className={isThemeMenuOpen ? "text-primary-foreground" : "text-primary"} />
            ) : (
              <Laptop className={cn("w-4 h-4", isThemeMenuOpen ? "text-primary-foreground" : "text-muted-foreground")} />
            )}
            {!isThemeMenuOpen && renderFloatingTag("Theme")}
          </button>

          {/* Theme 3-way dropdown menu */}
          {isThemeMenuOpen && (
            <div className="absolute right-0 mt-2.5 w-36 rounded-2xl border-0 bg-popover text-popover-foreground backdrop-blur-2xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.72)] p-1.5 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTheme("light");
                  setIsThemeMenuOpen(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-xl text-left font-medium transition cursor-pointer",
                  theme === "light"
                    ? "bg-primary/15 text-primary font-bold"
                    : "text-foreground hover:bg-secondary"
                )}
              >
                <div className="flex items-center gap-2">
                  <Sun className="w-3.5 h-3.5 text-primary" />
                  <span>Light</span>
                </div>
                {theme === "light" && <Check className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTheme("dark");
                  setIsThemeMenuOpen(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-xl text-left font-medium transition cursor-pointer",
                  theme === "dark"
                    ? "bg-primary/15 text-primary font-bold"
                    : "text-foreground hover:bg-secondary"
                )}
              >
                <div className="flex items-center gap-2">
                  <Moon className="w-3.5 h-3.5 text-primary" />
                  <span>Dark</span>
                </div>
                {theme === "dark" && <Check className="w-3.5 h-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => {
                  setTheme("system");
                  setIsThemeMenuOpen(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-xl text-left font-medium transition cursor-pointer",
                  theme === "system"
                    ? "bg-primary/15 text-primary font-bold"
                    : "text-foreground hover:bg-secondary"
                )}
              >
                <div className="flex items-center gap-2">
                  <Laptop className="w-3.5 h-3.5 text-primary" />
                  <span>System</span>
                </div>
                {theme === "system" && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>

        {/* 4. Standalone Settings Circle (Desktop Header Right) */}
        <Link
          href="/settings"
          aria-label="Settings"
          aria-current={isSettingsRoute ? "page" : undefined}
          className={cn(
            "hidden md:grid place-items-center group/nav relative h-10 w-10 rounded-full border-0 transition-all duration-200 active:scale-95",
            isSettingsRoute
              ? "bg-primary text-primary-foreground shadow-[0_8px_22px_-4px_rgba(0,214,100,0.45)]"
              : iconFloatClass
          )}
        >
          <CinematicSettingsIcon size={18} className="shrink-0" />
          {isSettingsRoute && (
            <span
              aria-hidden="true"
              className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-primary"
            />
          )}
          {renderFloatingTag("Settings")}
        </Link>

        {/* 5. Single Circle Profile Avatar (Always Last on the Right) */}
        <div className="relative" ref={accountMenuRef}>
          <button
            type="button"
            data-testid="topnav-profile-btn"
            onClick={() => {
              if (!isAuthenticated) {
                setIsGuestLoginDrawerOpen((prev) => !prev);
              } else {
                setIsAccountMenuOpen((prev) => !prev);
              }
            }}
            aria-label="User Account"
            aria-expanded={isAuthenticated ? isAccountMenuOpen : isGuestLoginDrawerOpen}
            className="group/nav relative h-10 w-10 rounded-full grid place-items-center overflow-hidden border-0 transition-transform active:scale-95 cursor-pointer bg-primary text-primary-foreground shadow-[0_8px_24px_-6px_rgba(0,0,0,0.6)]"
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.display_name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-full"
              />
            ) : isAuthenticated ? (
              <span className="text-xs font-bold leading-none">
                {userInitials}
              </span>
            ) : (
              <User className="w-4 h-4" />
            )}
            {!isAccountMenuOpen && !isGuestLoginDrawerOpen && renderFloatingTag("Account")}
          </button>

          {/* Account Popover Menu (Authenticated Users) */}
          {isAuthenticated && isAccountMenuOpen && (
            <div className="absolute right-0 mt-2.5 w-64 rounded-2xl bg-popover border-0 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.75)] p-2 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 text-xs">
              <div className="px-3 py-2.5 rounded-xl bg-secondary mb-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading font-semibold text-sm text-foreground truncate">
                    {user.display_name}
                  </p>
                  <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary/15 text-primary">
                    {planInfo.name}
                  </span>
                </div>
                <p className="text-[11px] text-muted-foreground truncate mt-0.5">
                  @{user.handle} • {user.email}
                </p>
              </div>

              <div className="space-y-0.5">
                <Link
                  href="/profile"
                  onClick={() => setIsAccountMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-foreground hover:bg-accent hover:text-primary transition-colors rounded-xl font-medium"
                >
                  <User className="w-4 h-4 text-muted-foreground" />
                  <span>My Profile</span>
                </Link>

                <Link
                  href="/settings"
                  onClick={() => setIsAccountMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-foreground hover:bg-accent hover:text-primary transition-colors rounded-xl font-medium"
                >
                  <Settings className="w-4 h-4 text-muted-foreground" />
                  <span>Settings</span>
                </Link>

                <Link
                  href="/billing"
                  onClick={() => setIsAccountMenuOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 text-foreground hover:bg-accent hover:text-primary transition-colors rounded-xl font-medium"
                >
                  <CreditCard className="w-4 h-4 text-muted-foreground" />
                  <span>Billing & Subscription</span>
                </Link>

                {isAdmin && (
                  <Link
                    href="/admin"
                    onClick={() => setIsAccountMenuOpen(false)}
                    className="flex items-center gap-2.5 px-3 py-2 text-primary hover:bg-primary/10 transition-colors rounded-xl font-medium"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    <span>Admin Console</span>
                  </Link>
                )}
              </div>

              <div className="pt-1.5 mt-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAccountMenuOpen(false);
                    signOut();
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors text-left font-medium rounded-xl cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* Floating Guest Account Menu */}
          {!isAuthenticated && isGuestLoginDrawerOpen && (
            <div
              role="region"
              aria-label="Account Access"
              data-testid="guest-account-panel"
              className="absolute right-0 mt-2.5 w-72 rounded-2xl bg-popover shadow-[0_24px_64px_-12px_rgba(0,0,0,0.75)] p-4 z-50 flex flex-col gap-3.5 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 border-0"
            >
              <div className="flex items-center justify-between gap-3">
                <CineasteLogo size={24} showWordmark={true} />
                <button
                  type="button"
                  onClick={() => setIsGuestLoginDrawerOpen(false)}
                  aria-label="Close account panel"
                  className="w-7 h-7 rounded-full bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground grid place-items-center transition cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1">
                <h2 className="font-heading text-sm font-semibold text-foreground tracking-tight">
                  Your Cinema Account
                </h2>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  Sign in or create an account to sync your library across devices.
                </p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  data-testid="sidepanel-login-btn"
                  onClick={() => {
                    setIsGuestLoginDrawerOpen(false);
                    openAuthModal("signin");
                  }}
                  className="w-full h-10 rounded-full bg-primary hover:brightness-110 text-primary-foreground font-heading font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-lg"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Log In</span>
                </button>

                <button
                  type="button"
                  data-testid="sidepanel-signup-btn"
                  onClick={() => {
                    setIsGuestLoginDrawerOpen(false);
                    openAuthModal("signup");
                  }}
                  className="w-full h-10 rounded-full bg-secondary hover:bg-accent text-foreground font-heading font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Sign Up</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
