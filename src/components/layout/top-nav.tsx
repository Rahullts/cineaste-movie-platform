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
  CinematicDashboardIcon,
  CinematicDiscoverIcon,
  CinematicLibraryIcon,
  CinematicSettingsIcon,
  CinematicSearchEmblem,
  CinematicVoiceWaveIcon,
  CinematicAiMoodIcon,
  CinematicQuickAddIcon,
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
 * Icon-only floating navigation: Dashboard, Discover, My Library, Settings.
 * Search appears exclusively on Dashboard & My Library routes.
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
  const showHeaderSearch = isDashboard || isLibraryRoute;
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

  const glassCapsuleClass = isLightMode
    ? "bg-white/90 backdrop-blur-xl border border-[#E2E5EE] shadow-[0_8px_28px_-6px_rgba(10,11,15,0.12)]"
    : "bg-[#101118]/90 backdrop-blur-xl border border-[#1E1F2A] shadow-[0_12px_32px_-6px_rgba(0,0,0,0.65)]";

  const iconBtnIdleClass = isLightMode
    ? "text-foreground/75 hover:text-foreground hover:bg-secondary/90"
    : "text-foreground/80 hover:text-foreground hover:bg-white/10";

  const navItems = [
    { label: "Dashboard", href: "/dashboard", active: isDashboard, icon: CinematicDashboardIcon },
    { label: "Discover", href: "/discover", active: isDiscoverRoute, icon: CinematicDiscoverIcon },
    { label: "My Library", href: "/library", active: isLibraryRoute, icon: CinematicLibraryIcon },
    { label: "Settings", href: "/settings", active: isSettingsRoute, icon: CinematicSettingsIcon },
  ];

  const renderFloatingTag = (label: string) => (
    <span
      role="tooltip"
      className="pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full bg-popover text-popover-foreground border border-border text-[11px] font-semibold tracking-tight whitespace-nowrap shadow-[0_10px_24px_-6px_rgba(0,0,0,0.45)] opacity-0 translate-y-1 group-hover/nav:opacity-100 group-hover/nav:translate-y-0 group-focus-visible/nav:opacity-100 group-focus-visible/nav:translate-y-0 transition-all duration-150 z-50"
    >
      {label}
    </span>
  );

  return (
    <header
      className={cn(
        "sticky top-0 z-40 h-16 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-10 select-none pointer-events-none transition-all duration-200",
        scrolled &&
          (isLightMode
            ? "bg-[#F6F7FB]/85 backdrop-blur-xl shadow-[0_6px_24px_-8px_rgba(10,11,15,0.1)]"
            : "bg-[#0A0B0F]/85 backdrop-blur-xl shadow-[0_8px_24px_-8px_rgba(0,0,0,0.55)]")
      )}
    >
      {/* 1. Brand Emblem + Icon-Only Borderless Navigation */}
      <div
        className={cn(
          "flex items-center gap-2 sm:gap-3 pl-3 pr-2 py-1.5 rounded-full shrink-0 pointer-events-auto transition-all",
          glassCapsuleClass
        )}
      >
        <Link
          href="/dashboard"
          aria-label="Cineaste Home"
          className="shrink-0 flex items-center gap-2 group cursor-pointer pr-1"
        >
          <CineasteLogo
            size={22}
            showWordmark={true}
            themeMode={isLightMode ? "light" : "dark"}
          />
        </Link>

        <nav aria-label="Main Navigation" className="hidden md:flex items-center gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={item.active ? "page" : undefined}
                className={cn(
                  "group/nav relative h-9 w-9 rounded-full grid place-items-center transition-all duration-200 active:scale-95",
                  item.active
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : iconBtnIdleClass
                )}
              >
                <Icon size={18} className="shrink-0" />
                {renderFloatingTag(item.label)}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Center Spacer */}
      <div className="flex-1" />

      {/* Right Utility Cluster (Borderless Icons + Single Circle Avatar) */}
      <div
        className={cn(
          "flex items-center gap-1 px-2 py-1.5 rounded-full shrink-0 relative pointer-events-auto transition-all",
          glassCapsuleClass
        )}
      >
        {/* 1. Bespoke Search Lens Emblem — Dashboard & My Library ONLY */}
        {showHeaderSearch && (
          <div className="relative" ref={searchContainerRef}>
            <button
              type="button"
              onClick={() => setIsSearchOpen((prev) => !prev)}
              aria-label="Search movies"
              aria-expanded={isSearchOpen}
              className={cn(
                "group/nav relative h-9 w-9 rounded-full grid place-items-center transition-all active:scale-95 cursor-pointer",
                isSearchOpen
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : iconBtnIdleClass
              )}
            >
              <CinematicSearchEmblem size={17} />
              {!isSearchOpen && renderFloatingTag("Search")}
            </button>

            {/* Compact Tab-like Search Popover */}
            {isSearchOpen && (
              <div className="absolute top-12 right-0 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200">
                <div className="w-[330px] sm:w-[440px] p-2.5 rounded-2xl bg-popover text-popover-foreground border border-border shadow-[0_24px_64px_-12px_rgba(0,0,0,0.72)] backdrop-blur-2xl">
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
        )}

        {/* 2. Quick Add Control (Icon-only borderless pill) */}
        <button
          type="button"
          onClick={handleQuickAddClick}
          aria-label="Quick Add Movie"
          className={cn(
            "group/nav relative h-9 w-9 rounded-full grid place-items-center transition-all active:scale-95 cursor-pointer bg-primary/15 text-primary hover:bg-primary hover:text-primary-foreground"
          )}
        >
          <CinematicQuickAddIcon size={17} />
          {renderFloatingTag("Quick Add")}
        </button>

        {/* 3. Light/Dark/System Theme Control */}
        <div className="relative" ref={themeMenuRef}>
          <button
            type="button"
            onClick={() => setIsThemeMenuOpen((prev) => !prev)}
            aria-label={`Theme: ${theme}. Click to switch theme.`}
            aria-expanded={isThemeMenuOpen}
            className={cn(
              "group/nav relative h-9 w-9 rounded-full grid place-items-center transition-all active:scale-95 cursor-pointer",
              isThemeMenuOpen
                ? "bg-primary text-primary-foreground shadow-sm"
                : iconBtnIdleClass
            )}
          >
            {theme === "light" ? (
              <Sun className="w-4 h-4 text-primary" />
            ) : theme === "dark" ? (
              <Moon className="w-4 h-4 text-primary" />
            ) : (
              <Laptop className="w-4 h-4 text-muted-foreground" />
            )}
            {!isThemeMenuOpen && renderFloatingTag("Theme")}
          </button>

          {/* Theme 3-way dropdown menu */}
          {isThemeMenuOpen && (
            <div className="absolute right-0 mt-2.5 w-36 rounded-2xl border border-border bg-popover text-popover-foreground backdrop-blur-2xl shadow-[0_24px_64px_-12px_rgba(0,0,0,0.72)] p-1.5 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 text-xs">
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

        {/* 4. Single Borderless Circle Profile Avatar */}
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
            className="group/nav relative h-9 w-9 rounded-full grid place-items-center overflow-hidden transition-transform active:scale-95 cursor-pointer bg-primary text-primary-foreground shadow-sm"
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
            <div className="absolute right-0 mt-2.5 w-64 rounded-2xl bg-popover border border-border shadow-[0_24px_64px_-12px_rgba(0,0,0,0.75)] p-2 z-50 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 text-xs">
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
              className="absolute right-0 mt-2.5 w-72 rounded-2xl bg-popover shadow-[0_24px_64px_-12px_rgba(0,0,0,0.75)] p-4 z-50 flex flex-col gap-3.5 origin-top-right animate-in fade-in slide-in-from-top-2 zoom-in-95 duration-200 border border-border"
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
