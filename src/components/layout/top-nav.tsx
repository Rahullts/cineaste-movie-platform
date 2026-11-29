"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import {
  Search,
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
  Mic,
  X,
  Check,
  SlidersHorizontal,
} from "lucide-react";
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
 * Consistent on EVERY page (Dashboard, Discover, Watchlist/Library, Settings).
 * 
 * Contains ONLY:
 * 1. Cineaste logo and brand name (sharp, fully visible, vertically aligned).
 * 2. Compact search icon/control (with tab popover: text, voice, AI mode).
 * 3. Quick Add control (green pill with white plus icon).
 * 4. Light/Dark/System theme control (working 3-way toggle/selector).
 * 5. User profile/avatar circle (avatar circle ONLY, no username text beside it).
 * 
 * NO filter button, NO extra plus icon, NO username text beside avatar, NO bell icon.
 */
export function TopNav({
  onOpenMobileMenu,
  onOpenCommandPalette,
  onOpenQuickAdd,
}: TopNavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const isDashboard = pathname === "/" || pathname === "/dashboard";
  const isDiscoverRoute = pathname.startsWith("/discover");
  const isJournalRoute = pathname.startsWith("/activity") || pathname === "/timeline" || pathname === "/import";
  const isLibraryRoute =
    pathname.startsWith("/library") ||
    pathname.startsWith("/watchlist") ||
    pathname === "/watched" ||
    pathname === "/favorites" ||
    pathname === "/collections";
  const showHeaderSearch = !isDiscoverRoute;
  const isFullBleed = isDashboard || pathname.startsWith("/movie/");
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
  const useLightHeaderChrome = isLightMode && !(isFullBleed && !scrolled);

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

  // Close header search popover when navigating to routes without header search (e.g. Discover)
  React.useEffect(() => {
    if (!showHeaderSearch) {
      setIsSearchOpen(false);
    }
  }, [showHeaderSearch]);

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

  // Cycle theme: dark -> light -> system -> dark
  const cycleTheme = () => {
    if (theme === "dark") setTheme("light");
    else if (theme === "light") setTheme("system");
    else setTheme("dark");
  };

  const planInfo = CINEASTE_PLANS[user.subscription.plan] || CINEASTE_PLANS.free;
  const userInitials = (user.display_name || user.email || "U")
    .slice(0, 1)
    .toUpperCase();

  const actionButtonIdleClass = useLightHeaderChrome
    ? "bg-black/[0.05] hover:bg-black/[0.1] text-foreground"
    : "bg-[#171F1C]/85 hover:bg-[#1E2724] text-[#E9E7DE] border border-[rgba(233,231,222,0.09)]";

  const navItems = [
    { label: "Discover", href: "/discover", active: isDiscoverRoute },
    { label: "My Library", href: "/library", active: isLibraryRoute },
    { label: "Journal", href: "/activity", active: isJournalRoute },
  ];

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10 select-none pointer-events-none transition-colors duration-200",
        scrolled
          ? isLightMode
            ? "bg-[#F6F5F0]/92 backdrop-blur-xl border-b border-border"
            : "bg-[#090C0D]/92 backdrop-blur-xl border-b border-[rgba(233,231,222,0.09)]"
          : isFullBleed
            ? "bg-gradient-to-b from-[#090C0D]/80 via-[#090C0D]/35 to-transparent"
            : "bg-background/85 backdrop-blur-md border-b border-border"
      )}
    >
      {/* 1. Brand Logo + Architectural Editorial Navigation */}
      <div className="flex items-center gap-6 lg:gap-8 shrink-0 pointer-events-auto">
        <Link
          href="/dashboard"
          aria-label="Cineaste Home"
          className="shrink-0 flex items-center gap-2 group cursor-pointer"
        >
          <CineasteLogo
            size={24}
            showWordmark={true}
            forceLightWordmark={isFullBleed && !scrolled}
          />
        </Link>

        <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-1.5">
          {navItems.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "relative px-3 py-1.5 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap",
                item.active
                  ? isFullBleed && !scrolled
                    ? "text-[#35D18A]"
                    : "text-primary"
                  : isFullBleed && !scrolled
                    ? "text-[#E9E7DE]/75 hover:text-[#E9E7DE] hover:bg-white/[0.06]"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted/70"
              )}
            >
              <span>{item.label}</span>
              {item.active && (
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute inset-x-3 -bottom-[1px] h-[2px] rounded-full",
                    isFullBleed && !scrolled ? "bg-[#35D18A]" : "bg-primary"
                  )}
                />
              )}
            </Link>
          ))}
        </nav>
      </div>

      {/* Center Spacer */}
      <div className="flex-1" />

      {/* Right Controls Container */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0 relative pointer-events-auto">
        {/* 1. Compact Search Access — Shown outside Discover (Discover integrates primary command search) */}
        {showHeaderSearch && (
          <div className="relative" ref={searchContainerRef}>
            <button
              type="button"
              onClick={() => setIsSearchOpen((prev) => !prev)}
              aria-label="Search movies"
              aria-expanded={isSearchOpen}
              title="Search films, voice mode, AI mode"
              className={cn(
                "h-9 w-9 rounded-lg grid place-items-center transition-colors active:scale-95 cursor-pointer backdrop-blur-md",
                isSearchOpen
                  ? "bg-primary/20 text-primary border border-primary/35"
                  : actionButtonIdleClass
              )}
            >
              <Search className="w-4 h-4 stroke-[1.75]" />
            </button>

            {/* Compact Tab-like Search Popover */}
            {isSearchOpen && (
              <div className="absolute top-12 right-0 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200">
                <div className="w-[330px] sm:w-[440px] p-2 rounded-xl bg-popover text-popover-foreground border border-border shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] backdrop-blur-2xl">
                  <form
                    onSubmit={handleSearchSubmit}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-background/70 border border-border transition-colors focus-within:border-primary/40"
                  >
                    <Search className="w-4 h-4 text-muted-foreground shrink-0 stroke-[1.75]" />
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
                        className="p-1 rounded-md text-muted-foreground hover:text-foreground cursor-pointer"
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
                        "h-7 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition cursor-pointer shrink-0",
                        isAiMode
                          ? "bg-[#00D664] text-[#050608]"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted"
                      )}
                    >
                      <SlidersHorizontal className="w-3 h-3" />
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
                        "p-1.5 rounded-lg transition-colors cursor-pointer shrink-0",
                        isListeningVoice
                          ? "bg-rose-500 text-white animate-pulse"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted"
                      )}
                    >
                      <Mic className="w-4 h-4" />
                    </button>

                    {/* Close Tab Button */}
                    <button
                      type="button"
                      onClick={() => setIsSearchOpen(false)}
                      aria-label="Close search"
                      className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted cursor-pointer"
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
                          ? "bg-rose-500/12 text-rose-400"
                          : "bg-[#00D878]/12 text-[#00D878]"
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full shrink-0",
                            voiceError
                              ? "bg-rose-400"
                              : isListeningVoice
                                ? "bg-[#00D878] animate-ping"
                                : "bg-[#00D878]"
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
        )}

        {/* 2. Quick Add Control */}
        <button
          type="button"
          onClick={handleQuickAddClick}
          aria-label="Quick Add Movie"
          title="Quick Add Movie (Cmd/Ctrl+K)"
          className={cn(
            "h-9 px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-medium transition-colors active:scale-95 cursor-pointer backdrop-blur-md",
            actionButtonIdleClass,
            "hover:text-primary"
          )}
        >
          <Plus className="w-3.5 h-3.5 stroke-[2] text-primary" />
          <span className="hidden sm:inline">Quick Add</span>
        </button>

        {/* 3. Light/Dark/System Theme Control */}
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setIsThemeMenuOpen((prev) => !prev)}
            aria-label={`Theme: ${theme}. Click to switch theme.`}
            aria-expanded={isThemeMenuOpen}
            title={`Current theme: ${theme}. Click to change.`}
            className={cn(
              "h-9 w-9 rounded-lg grid place-items-center transition-colors active:scale-95 cursor-pointer backdrop-blur-md",
              isThemeMenuOpen
                ? "bg-primary/20 text-primary border border-primary/35"
                : actionButtonIdleClass
            )}
          >
            {theme === "light" ? (
              <Sun className="w-4 h-4 text-gold" />
            ) : theme === "dark" ? (
              <Moon className="w-4 h-4 text-primary" />
            ) : (
              <Laptop className="w-4 h-4 text-muted-foreground" />
            )}
          </button>

          {/* Theme 3-way dropdown menu (Borderless Floating Tonal Surface) */}
          {isThemeMenuOpen && (
            <div className="absolute right-0 mt-2 w-36 rounded-2xl border-0 bg-popover dark:bg-[#12141F] text-popover-foreground backdrop-blur-2xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] p-1.5 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 text-xs">
              <button
                type="button"
                onClick={() => {
                  setTheme("light");
                  setIsThemeMenuOpen(false);
                }}
                className={cn(
                  "w-full flex items-center justify-between px-3 py-2 rounded-xl text-left font-medium transition cursor-pointer",
                  theme === "light"
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-muted"
                )}
              >
                <div className="flex items-center gap-2">
                  <Sun className="w-3.5 h-3.5 text-[#FBBF24]" />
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
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-muted"
                )}
              >
                <div className="flex items-center gap-2">
                  <Moon className="w-3.5 h-3.5 text-[#00D878]" />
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
                    ? "bg-primary/10 text-primary font-bold"
                    : "text-foreground hover:bg-muted"
                )}
              >
                <div className="flex items-center gap-2">
                  <Laptop className="w-3.5 h-3.5 text-[#60A5FA]" />
                  <span>System</span>
                </div>
                {theme === "system" && <Check className="w-3.5 h-3.5" />}
              </button>
            </div>
          )}
        </div>

        {/* ================================================================= */}
        {/* 4. User Profile Control (Opens Login Side Panel when Guest)       */}
        {/* ================================================================= */}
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
            title={isAuthenticated ? user.display_name : "Account"}
            className={cn(
              "h-9 w-9 rounded-lg grid place-items-center overflow-hidden transition-colors active:scale-95 cursor-pointer backdrop-blur-md group",
              isAccountMenuOpen || isGuestLoginDrawerOpen
                ? "bg-primary/20 text-primary border border-primary/35"
                : actionButtonIdleClass
            )}
          >
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.display_name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : isAuthenticated ? (
              <span className="text-xs font-semibold text-white">
                {userInitials}
              </span>
            ) : (
              <User className="w-4 h-4" />
            )}
          </button>

          {/* Account Popover Menu (Authenticated Users) */}
          {isAuthenticated && isAccountMenuOpen && (
            <div className="absolute right-0 mt-2.5 w-64 rounded-2xl bg-popover dark:bg-[#12141F] border-0 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] p-2 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 text-xs">
              <div className="px-3 py-2.5 rounded-xl bg-secondary dark:bg-white/[0.05] mb-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-heading font-semibold text-sm text-foreground truncate">
                    {user.display_name}
                  </p>
                  <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#00D878]/15 text-[#00D878]">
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
                    className="flex items-center gap-2.5 px-3 py-2 text-[#00D878] hover:bg-[#00D878]/10 transition-colors rounded-xl font-medium"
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
                  className="w-full flex items-center gap-2.5 px-3 py-2 text-destructive hover:bg-destructive/10 transition-colors text-left font-medium rounded-xl cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}

          {/* Floating Guest Account Menu (Positioned directly under avatar) */}
          {!isAuthenticated && isGuestLoginDrawerOpen && (
            <div
              role="region"
              aria-label="Account Access"
              data-testid="guest-account-panel"
              className="absolute right-0 mt-2.5 w-72 rounded-2xl bg-popover dark:bg-[#12141F] shadow-[0_24px_64px_-12px_rgba(0,0,0,0.85)] p-4 z-50 flex flex-col gap-3.5 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 border-0"
            >
              <div className="flex items-center justify-between gap-3">
                <CineasteLogo size={24} showWordmark={true} />
                <button
                  type="button"
                  onClick={() => setIsGuestLoginDrawerOpen(false)}
                  aria-label="Close account panel"
                  className="w-7 h-7 rounded-full bg-secondary hover:bg-accent dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-muted-foreground hover:text-foreground grid place-items-center transition cursor-pointer shrink-0"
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
                  className="w-full h-10 rounded-xl bg-[#00D878] hover:bg-[#00C26B] text-[#050608] font-heading font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer shadow-lg shadow-[#00D878]/15"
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
                  className="w-full h-10 rounded-xl bg-secondary hover:bg-accent dark:bg-white/[0.08] dark:hover:bg-white/[0.14] text-foreground font-heading font-semibold text-xs sm:text-sm flex items-center justify-center gap-2 transition active:scale-[0.98] cursor-pointer"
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
