"use client";

import * as React from "react";
import Link from "next/link";
import {
  UserRound,
  Settings,
  CreditCard,
  LogOut,
  LogIn,
  UserPlus,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Check,
  X,
} from "lucide-react";
import { CINEASTE_PLANS, useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { useTheme } from "@/lib/theme-context";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { getCompositeKey } from "@/lib/media-identity";
import { formatYear } from "@/lib/utils";
import {
  GENRE_SPECTRUM_COLORS,
  HEADER_SIGNATURE_STORAGE_KEY,
  HEADER_SPOILER_STORAGE_KEY,
  HEADER_TILT_STORAGE_KEY,
  LightFilament,
  PROFILE_AURAS,
  SMOKED_GLASS_STYLE,
  getFilmGlow,
  getGlassBackdropUrl,
  getGlassPosterUrl,
  getMovieGenreLabels,
  useHeaderTrendingPool,
  type ProfileAura,
} from "./header-glass-shared";
import type { Movie } from "@/types";

export interface LiquidGlassProfileDockProps {
  isOpen: boolean;
  onClose: () => void;
  aura: ProfileAura;
  onChangeAura: (aura: ProfileAura) => void;
  onToast?: (msg: string) => void;
}

/**
 * UI 3 — Profile Icon / App Avatar: "Chromatic Member Identity Studio"
 * Borderless smoked liquid glass with live avatar/profile picture, spinning
 * chromatic aperture ring, real Favorites/Watched/Watchlist 3-poster stack,
 * live Taste Spectrum, and honest in-place Profile / Settings / Billing views.
 */
export function LiquidGlassProfileDock({
  isOpen,
  onClose,
  aura,
  onChangeAura,
  onToast,
}: LiquidGlassProfileDockProps) {
  const { user, isAdmin, isAuthenticated, updateProfile, signOut, openAuthModal } = useUser();
  const library = useLibrary();
  const { resolvedTheme, setTheme } = useTheme();
  const { pool: trendingPool } = useHeaderTrendingPool(isOpen);

  const [subView, setSubView] = React.useState<"main" | "profile" | "settings" | "billing">("main");
  const [confirmLogout, setConfirmLogout] = React.useState(false);
  const [hoveredStackIdx, setHoveredStackIdx] = React.useState<number | null>(null);
  const [hoveredGenre, setHoveredGenre] = React.useState<{
    name: string;
    pct: number;
    color: string;
  } | null>(null);
  const [spot, setSpot] = React.useState({ x: 50, y: 15 });
  const [tilt, setTilt] = React.useState({ x: 0, y: 0 });
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  const [displayName, setDisplayName] = React.useState(user.display_name || "Guest Cinephile");
  const [bioLine, setBioLine] = React.useState(user.bio || "");
  const [signatureKey, setSignatureKey] = React.useState<string>("");
  const [tiltEnabled, setTiltEnabled] = React.useState(true);
  const [spoilerShield, setSpoilerShield] = React.useState(true);

  React.useEffect(() => {
    setDisplayName(user.display_name || "Guest Cinephile");
    setBioLine(user.bio || "");
    setAvatarFailed(false);
  }, [user.display_name, user.bio, user.avatar_url]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const savedSig = localStorage.getItem(HEADER_SIGNATURE_STORAGE_KEY);
      if (savedSig) setSignatureKey(savedSig);
      const savedTilt = localStorage.getItem(HEADER_TILT_STORAGE_KEY);
      if (savedTilt === "0") setTiltEnabled(false);
      const savedSpoiler = localStorage.getItem(HEADER_SPOILER_STORAGE_KEY);
      if (savedSpoiler === "0") setSpoilerShield(false);
    } catch {}
  }, []);

  React.useEffect(() => {
    if (!isOpen) {
      setConfirmLogout(false);
      setHoveredStackIdx(null);
      setHoveredGenre(null);
      setSubView("main");
      setTilt({ x: 0, y: 0 });
    }
  }, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // Genuine archive stats (strictly 2-state Watched / Unwatched; zero "Watching")
  const seenCount = React.useMemo(
    () => (library.movies || []).filter((m) => isWatchedStatus(m.status)).length,
    [library.movies]
  );
  const savedCount = React.useMemo(
    () => (library.movies || []).filter((m) => isUnwatchedStatus(m.status)).length,
    [library.movies]
  );
  const favCount = React.useMemo(
    () => (library.movies || []).filter((m) => Boolean(m.is_favorite)).length,
    [library.movies]
  );

  // Build 3-poster mini stack strictly from real Favorites -> Watched -> Watchlist -> Trending fallback
  const signatureItems = React.useMemo(() => {
    const picked: Movie[] = [];
    const seen = new Set<string>();
    const pushList = (list: Movie[]) => {
      for (const m of list) {
        if (picked.length >= 3) break;
        const k = getCompositeKey(m);
        if (seen.has(k)) continue;
        seen.add(k);
        picked.push(m);
      }
    };
    pushList((library.movies || []).filter((m) => m.is_favorite));
    pushList((library.movies || []).filter((m) => isWatchedStatus(m.status)));
    pushList((library.movies || []).filter((m) => isUnwatchedStatus(m.status)));
    pushList(trendingPool);
    return picked;
  }, [library.movies, trendingPool]);

  const backdropChoices = React.useMemo(() => {
    const merged: Movie[] = [];
    const seen = new Set<string>();
    for (const m of [...signatureItems, ...trendingPool]) {
      const k = getCompositeKey(m);
      if (seen.has(k)) continue;
      seen.add(k);
      merged.push(m);
      if (merged.length >= 5) break;
    }
    return merged;
  }, [signatureItems, trendingPool]);

  const focusedItem = React.useMemo(() => {
    if (hoveredStackIdx !== null && signatureItems[hoveredStackIdx]) {
      return signatureItems[hoveredStackIdx];
    }
    if (signatureKey) {
      const found = [...(library.movies || []), ...trendingPool].find(
        (m) => getCompositeKey(m) === signatureKey
      );
      if (found) return found;
    }
    return signatureItems[0] || trendingPool[0] || null;
  }, [hoveredStackIdx, signatureItems, signatureKey, library.movies, trendingPool]);

  // Real Taste Spectrum derived from user's library (honest empty fallback if library is empty)
  const tasteSpectrum = React.useMemo(() => {
    const counts: Record<string, number> = {};
    for (const m of library.movies || []) {
      for (const g of getMovieGenreLabels(m, 3)) {
        counts[g] = (counts[g] || 0) + 1;
      }
    }
    const entries = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4);
    if (entries.length === 0) return [];
    const total = entries.reduce((sum, [, n]) => sum + n, 0) || 1;
    return entries.map(([name, count]) => ({
      name,
      pct: Math.round((count / total) * 100),
      color: GENRE_SPECTRUM_COLORS[name] || "#60A5FA",
    }));
  }, [library.movies]);

  if (!isOpen) return null;

  const focusedGlow = getFilmGlow(focusedItem);
  const activeBackdrop = getGlassBackdropUrl(focusedItem);
  const activeGlow = hoveredStackIdx !== null && focusedItem ? focusedGlow.glow : aura.c1;
  const activeGlow2 = hoveredStackIdx !== null && focusedItem ? focusedGlow.glow2 : aura.c2;
  const activeAccent = hoveredStackIdx !== null && focusedItem ? focusedGlow.accent : aura.accent;

  const planId = user.subscription?.plan || "free";
  const planDef = CINEASTE_PLANS[planId] || CINEASTE_PLANS.free;
  const isPaidPlan = isAuthenticated && (planId === "pro" || planId === "premium");
  const initials = (user.display_name?.trim()?.[0] || "C").toUpperCase();
  const hasAvatar = Boolean(user.avatar_url && !avatarFailed);
  const isDarkMode = resolvedTheme !== "light";

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    setSpot({ x: Math.round(px * 100), y: Math.round(py * 100) });
    if (tiltEnabled) {
      setTilt({
        x: Number(((0.5 - py) * 5.2).toFixed(2)),
        y: Number(((px - 0.5) * 6.0).toFixed(2)),
      });
    }
  };

  const handleSaveSignature = (key: string, title?: string) => {
    setSignatureKey(key);
    try {
      localStorage.setItem(HEADER_SIGNATURE_STORAGE_KEY, key);
    } catch {}
    if (title) onToast?.(`Backdrop: ${title}`);
  };

  const handleSaveIdentity = async () => {
    const trimmedName = displayName.trim() || user.display_name;
    await updateProfile({ display_name: trimmedName, bio: bioLine.trim() });
    onToast?.("Profile updated");
    setSubView("main");
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center sm:justify-end sm:pr-8 pt-[74px] px-4 bg-black/45 backdrop-blur-[2px]"
      onClick={onClose}
      data-testid="header-profile-dock-backdrop"
    >
      <div
        role="menu"
        aria-label="Account"
        data-testid={isAuthenticated ? "profile-account-menu" : "guest-account-panel"}
        onClick={(e) => e.stopPropagation()}
        onMouseMove={handleMouseMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
        className="glass-veil-in relative w-full max-w-[322px] rounded-[28px] overflow-hidden p-4 text-white transition-transform duration-200 ease-out"
        style={{
          ...SMOKED_GLASS_STYLE,
          transform: `perspective(960px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)`,
        }}
      >
        {/* Ultra-Muted Poster Wash (prevents warm/teal bleed through pure black glass) */}
        {activeBackdrop && (
          <img
            src={activeBackdrop}
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 blur-[44px] opacity-[0.045] grayscale-[0.85] transition-all duration-700"
          />
        )}

        {/* Whisper Corner Auras */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-16 -right-10 h-36 w-44 rounded-full blur-3xl opacity-[0.09] transition-colors duration-700 aura-float"
          style={{ background: activeGlow }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 -left-10 h-36 w-44 rounded-full blur-3xl opacity-[0.09] transition-colors duration-700 aura-float-slow"
          style={{ background: activeGlow2 }}
        />

        {/* Cursor-Tracked Liquid Specular Sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle 180px at ${spot.x}% ${spot.y}%, rgba(255, 255, 255, 0.055), transparent 72%)`,
          }}
        />

        {/* Top Optical Glass Rim Reflection */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-8 top-0 h-[1px]"
          style={{
            background:
              "linear-gradient(90deg, transparent, rgba(255, 255, 255, 0.22), transparent)",
          }}
        />

        {/* HEADER STAGE: APERTURE-RING AVATAR / PROFILE PICTURE + IDENTITY */}
        <div className="relative z-10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-3 min-w-0">
            {subView !== "main" ? (
              <button
                type="button"
                aria-label="Back to account overview"
                onClick={() => setSubView("main")}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-400/[0.12] text-white hover:bg-white hover:text-[#020617] transition-all cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            ) : (
              <div className="relative h-11 w-11 shrink-0 flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="absolute inset-0 rounded-full ring-spin-slow opacity-75"
                  style={{
                    background: `conic-gradient(from 0deg, ${aura.dot}, rgba(226,232,240,0.9), transparent 55%, ${activeAccent}, ${aura.dot})`,
                  }}
                />
                <div className="relative flex h-[38px] w-[38px] items-center justify-center rounded-full overflow-hidden bg-[#09090B] text-[14px] font-extrabold text-white shadow-inner">
                  {hasAvatar ? (
                    <img
                      src={user.avatar_url}
                      alt={user.display_name}
                      onError={() => setAvatarFailed(true)}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <span>{initials}</span>
                  )}
                </div>
                {isAuthenticated && (
                  <span
                    aria-hidden="true"
                    className="absolute bottom-0 right-0 h-2.5 w-2.5 rounded-full bg-[#34D399]"
                    style={{
                      boxShadow: "0 0 0 2px #09090B, 0 0 10px rgba(52,211,153,0.7)",
                    }}
                  />
                )}
              </div>
            )}

            <div className="min-w-0">
              {subView === "main" ? (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[14.5px] font-bold tracking-tight text-white truncate">
                      {isAuthenticated ? user.display_name : "Cineaste Account"}
                    </span>
                    {isPaidPlan && (
                      <span
                        className="relative overflow-hidden shrink-0 rounded-full px-1.5 py-[1px] text-[8.5px] font-extrabold tracking-[0.14em] text-[#020617] uppercase"
                        style={{
                          background: `linear-gradient(110deg, #F8FAFC 0%, ${activeAccent} 50%, #E2E8F0 100%)`,
                        }}
                      >
                        <span className="relative z-10">{planId}</span>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 pro-shimmer"
                          style={{
                            background:
                              "linear-gradient(90deg, transparent, rgba(255,255,255,0.9), transparent)",
                          }}
                        />
                      </span>
                    )}
                  </div>
                  <div className="text-[10.5px] text-slate-400/70 truncate">
                    {isAuthenticated ? `@${user.handle}` : "Local Vault Session"}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-[14px] font-bold tracking-tight text-white capitalize">
                    {subView === "profile" ? "Personal Profile" : subView}
                  </div>
                  <div className="text-[10px] text-slate-400/70 truncate">
                    {subView === "profile"
                      ? "Identity, bio & signature glass backdrop"
                      : subView === "settings"
                        ? "Optical glass & display preferences"
                        : `Cineaste ${planDef.name} Plan`}
                  </div>
                </>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Account Menu"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-slate-400/60 hover:bg-blue-400/[0.12] hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Shared Sapphire / Ice-Blue Light Filament */}
        <div className="relative z-10 mt-3 mb-3.5">
          <LightFilament mode="idle" accent={activeAccent} typing={hoveredStackIdx !== null} />
        </div>

        {/* MAIN VIEW */}
        {subView === "main" && (
          <div className="relative z-10 space-y-3">
            {/* Cinema Identity Strip: 3-Poster Stack + Live Counts + Taste Spectrum */}
            <div
              className="rounded-[20px] p-3 transition-all duration-300"
              style={{
                background: "rgba(255, 255, 255, 0.032)",
                boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.055)",
              }}
            >
              <div className="flex items-center justify-between gap-3">
                <div
                  className="relative flex h-[60px] w-[108px] shrink-0 items-center"
                  onMouseLeave={() => setHoveredStackIdx(null)}
                >
                  {signatureItems.map((item, idx) => {
                    const poster = getGlassPosterUrl(item, 154);
                    const glow = getFilmGlow(item);
                    const fanned = hoveredStackIdx !== null;
                    const isActive = hoveredStackIdx === idx;
                    const tx = fanned ? idx * 31 : idx * 20;
                    const rot = fanned ? (idx - 1) * 7 : (idx - 1) * 6;
                    const sc = isActive ? 1.12 : fanned ? 0.94 : 1;
                    return (
                      <button
                        key={getCompositeKey(item)}
                        type="button"
                        aria-label={`Preview ${item.title}`}
                        onMouseEnter={() => setHoveredStackIdx(idx)}
                        onClick={() => handleSaveSignature(getCompositeKey(item), item.title)}
                        className="absolute left-0 w-[40px] aspect-[2/3] rounded-lg overflow-hidden transition-all duration-300 ease-out focus:outline-none cursor-pointer"
                        style={{
                          transform: `translateX(${tx}px) rotate(${rot}deg) scale(${sc}) translateY(${isActive ? -4 : 0}px)`,
                          zIndex: isActive ? 30 : 10 + idx,
                          background: `linear-gradient(155deg, ${glow.p1}, ${glow.p0})`,
                          boxShadow: isActive
                            ? "0 12px 24px -6px rgba(0,0,0,0.95), 0 0 16px -4px rgba(59,130,246,0.5)"
                            : "0 8px 16px -6px rgba(0,0,0,0.88)",
                        }}
                      >
                        {poster && (
                          <img src={poster} alt={item.title} className="h-full w-full object-cover" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Live Archive Stat Triad on Pure Dark Pills */}
                <div className="grid grid-cols-3 gap-1.5 flex-1 text-center">
                  {[
                    { label: "Seen", value: seenCount, dot: "#34D399" },
                    { label: "Saved", value: savedCount, dot: "#38BDF8" },
                    { label: "Favs", value: favCount, dot: "#FB7185" },
                  ].map((st) => (
                    <div
                      key={st.label}
                      className="rounded-2xl py-2 px-1"
                      style={{ background: "rgba(0, 0, 0, 0.58)" }}
                    >
                      <div className="text-[14px] font-extrabold leading-none text-white tabular-nums">
                        {st.value}
                      </div>
                      <div className="mt-1 flex items-center justify-center gap-1 text-[9px] font-semibold uppercase tracking-wider text-slate-400/75">
                        <span className="h-1 w-1 rounded-full" style={{ background: st.dot }} />
                        <span>{st.label}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Hover Whisper / Bio */}
              <div className="mt-2.5 flex items-center justify-between gap-2 text-[10px]">
                <span className="truncate font-medium text-slate-200/75">
                  {hoveredStackIdx !== null && focusedItem
                    ? `${focusedItem.title} · ${formatYear(focusedItem.release_date || focusedItem.first_air_date) || "TBA"}`
                    : hoveredGenre
                      ? `${hoveredGenre.name} · ${hoveredGenre.pct}% of archive`
                      : user.bio || "Personal film & TV archive"}
                </span>
                {tasteSpectrum.length > 0 && (
                  <span className="shrink-0 font-semibold uppercase tracking-wider text-slate-400/55">
                    DNA
                  </span>
                )}
              </div>

              {/* Optical Genre Taste Spectrum (Live from library) */}
              {tasteSpectrum.length > 0 && (
                <div
                  className="mt-1.5 flex h-[5px] w-full gap-1 rounded-full overflow-hidden"
                  onMouseLeave={() => setHoveredGenre(null)}
                >
                  {tasteSpectrum.map((seg) => (
                    <button
                      key={seg.name}
                      type="button"
                      aria-label={`${seg.name} ${seg.pct}%`}
                      onMouseEnter={() => setHoveredGenre(seg)}
                      className="h-full rounded-full transition-all duration-300 cursor-pointer"
                      style={{
                        width: `${Math.max(seg.pct, 12)}%`,
                        background: seg.color,
                        opacity: hoveredGenre && hoveredGenre.name !== seg.name ? 0.3 : 0.9,
                        boxShadow: hoveredGenre?.name === seg.name ? `0 0 12px ${seg.color}` : "none",
                      }}
                    />
                  ))}
                </div>
              )}
            </div>

            {/* Asymmetric Glass Action Bento */}
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setSubView("profile")}
                className="group flex w-full items-center justify-between rounded-[18px] p-2.5 pr-3.5 text-left transition-all duration-200 hover:-translate-y-[1px] hover:bg-white/[0.06] cursor-pointer"
                style={{
                  background: "rgba(255, 255, 255, 0.032)",
                  boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.055)",
                }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-slate-100 transition-all duration-200 group-hover:bg-white group-hover:text-[#020617]"
                    style={{ background: "rgba(255, 255, 255, 0.06)" }}
                  >
                    <UserRound className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[12.5px] font-bold text-white leading-tight truncate">
                      Personal Profile
                    </div>
                    <div className="mt-0.5 text-[10px] text-slate-400/70 truncate">
                      Identity, bio &amp; glass backdrop
                    </div>
                  </div>
                </div>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-400/60 transition-all duration-200 group-hover:translate-x-0.5 group-hover:text-white" />
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setSubView("settings")}
                  className="group flex flex-col justify-between rounded-[18px] p-3 text-left transition-all duration-200 hover:-translate-y-[1px] hover:bg-white/[0.06] cursor-pointer"
                  style={{
                    background: "rgba(255, 255, 255, 0.032)",
                    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.055)",
                  }}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-slate-200 group-hover:bg-white group-hover:text-[#020617] transition-colors">
                      <Settings className="h-3.5 w-3.5" />
                    </div>
                    <span className="h-1.5 w-1.5 rounded-full bg-[#34D399]" />
                  </div>
                  <div className="mt-2.5">
                    <div className="text-[12px] font-bold text-white leading-tight">Settings</div>
                    <div className="mt-0.5 text-[9.5px] text-slate-400/65 truncate">
                      {isDarkMode ? "Obsidian" : "Daylight"} · {tiltEnabled ? "3D Tilt" : "Flat"}
                    </div>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setSubView("billing")}
                  className="group flex flex-col justify-between rounded-[18px] p-3 text-left transition-all duration-200 hover:-translate-y-[1px] hover:bg-white/[0.06] cursor-pointer"
                  style={{
                    background: "rgba(255, 255, 255, 0.032)",
                    boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.055)",
                  }}
                >
                  <div className="flex items-center justify-between w-full">
                    <div className="flex h-7 w-7 items-center justify-center rounded-full bg-white/[0.06] text-slate-200 group-hover:bg-white group-hover:text-[#020617] transition-colors">
                      <CreditCard className="h-3.5 w-3.5" />
                    </div>
                    <span
                      className="text-[9px] font-extrabold tracking-wider uppercase"
                      style={{ color: isPaidPlan ? activeAccent : "rgba(148,163,184,0.75)" }}
                    >
                      {planDef.name}
                    </span>
                  </div>
                  <div className="mt-2.5">
                    <div className="text-[12px] font-bold text-white leading-tight">Billing</div>
                    <div className="mt-0.5 text-[9.5px] text-slate-400/65 truncate">
                      {isPaidPlan ? `₹${planDef.price}/mo` : "Manage plan"}
                    </div>
                  </div>
                </button>
              </div>

              {isAuthenticated && isAdmin && (
                <Link
                  href="/admin"
                  onClick={onClose}
                  className="flex w-full items-center justify-between rounded-[16px] bg-white/[0.032] px-3 py-2 text-[11.5px] font-semibold text-emerald-300 hover:bg-white/[0.06] transition-colors"
                >
                  <span className="inline-flex items-center gap-2">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    Admin Console
                  </span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              )}
            </div>
          </div>
        )}

        {/* SUB-VIEW: PERSONAL PROFILE */}
        {subView === "profile" && (
          <div className="relative z-10 space-y-3.5">
            <div className="space-y-2">
              <label className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400/70 px-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full rounded-2xl bg-blue-400/[0.08] px-3.5 py-2 text-[12.5px] font-semibold text-white placeholder-slate-400/45 focus:outline-none focus:bg-blue-400/[0.14] transition-colors"
              />
            </div>

            <div className="space-y-2">
              <label className="block text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400/70 px-1">
                Bio Line
              </label>
              <input
                type="text"
                value={bioLine}
                onChange={(e) => setBioLine(e.target.value)}
                className="w-full rounded-2xl bg-blue-400/[0.08] px-3.5 py-2 text-[12px] text-slate-100 placeholder-slate-400/45 focus:outline-none focus:bg-blue-400/[0.14] transition-colors"
              />
            </div>

            {backdropChoices.length > 0 && (
              <div className="space-y-2">
                <div className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-400/70 px-1">
                  Signature Glass Backdrop
                </div>
                <div className="grid grid-cols-5 gap-2">
                  {backdropChoices.map((item) => {
                    const k = getCompositeKey(item);
                    const picked = (signatureKey || getCompositeKey(focusedItem || item)) === k;
                    const poster = getGlassPosterUrl(item, 154);
                    const glow = getFilmGlow(item);
                    return (
                      <button
                        key={k}
                        type="button"
                        title={item.title}
                        onClick={() => handleSaveSignature(k, item.title)}
                        className="relative aspect-[2/3] rounded-xl overflow-hidden transition-all duration-200 cursor-pointer"
                        style={{
                          background: `linear-gradient(155deg, ${glow.p1}, ${glow.p0})`,
                          transform: picked ? "scale(1.06)" : "scale(0.96)",
                          opacity: picked ? 1 : 0.55,
                          boxShadow: picked ? "0 10px 22px -6px rgba(59,130,246,0.5)" : "none",
                        }}
                      >
                        {poster && (
                          <img src={poster} alt={item.title} className="h-full w-full object-cover" />
                        )}
                        {picked && (
                          <span className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[#020617]">
                            <Check className="h-2.5 w-2.5" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex items-center gap-2 pt-0.5">
              <button
                type="button"
                onClick={() => void handleSaveIdentity()}
                className="flex-1 rounded-full bg-white py-2 text-[12px] font-bold text-[#020617] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                Save Identity
              </button>
              <Link
                href="/profile"
                onClick={onClose}
                className="rounded-full bg-blue-400/[0.10] px-3.5 py-2 text-[11.5px] font-semibold text-slate-100 hover:bg-blue-400/[0.18] transition-colors"
              >
                Full Page
              </Link>
            </div>
          </div>
        )}

        {/* SUB-VIEW: SETTINGS */}
        {subView === "settings" && (
          <div className="relative z-10 space-y-2">
            {[
              {
                id: "theme",
                label: "Dark Cinema Room",
                sub: "Toggle obsidian dark vs daylight theme",
                enabled: isDarkMode,
                toggle: () => {
                  setTheme(isDarkMode ? "light" : "dark");
                  onToast?.(isDarkMode ? "Light mode" : "Dark mode");
                },
              },
              {
                id: "tilt",
                label: "3D Optical Tilt",
                sub: "Subtle crystal parallax on hover",
                enabled: tiltEnabled,
                toggle: () => {
                  const next = !tiltEnabled;
                  setTiltEnabled(next);
                  if (!next) setTilt({ x: 0, y: 0 });
                  try {
                    localStorage.setItem(HEADER_TILT_STORAGE_KEY, next ? "1" : "0");
                  } catch {}
                },
              },
              {
                id: "spoiler",
                label: "Spoiler Shield",
                sub: "Prefer spoiler-safe overview previews",
                enabled: spoilerShield,
                toggle: () => {
                  const next = !spoilerShield;
                  setSpoilerShield(next);
                  try {
                    localStorage.setItem(HEADER_SPOILER_STORAGE_KEY, next ? "1" : "0");
                  } catch {}
                },
              },
            ].map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={row.toggle}
                className="flex w-full items-center justify-between gap-3 rounded-[18px] bg-blue-400/[0.08] px-3.5 py-2.5 text-left hover:bg-blue-400/[0.14] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-[12px] font-semibold text-white">{row.label}</div>
                  <div className="text-[10px] text-slate-400/65 truncate">{row.sub}</div>
                </div>
                <span
                  className="relative flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors duration-200"
                  style={{
                    background: row.enabled
                      ? "rgba(248,250,252,0.95)"
                      : "rgba(59,130,246,0.18)",
                  }}
                >
                  <span
                    className="h-4 w-4 rounded-full transition-transform duration-200"
                    style={{
                      background: row.enabled ? "#020617" : "rgba(226,232,240,0.75)",
                      transform: row.enabled ? "translateX(16px)" : "translateX(0px)",
                    }}
                  />
                </span>
              </button>
            ))}

            <Link
              href="/settings"
              onClick={onClose}
              className="mt-1 flex w-full items-center justify-center gap-1.5 rounded-full bg-blue-400/[0.08] py-2 text-[11.5px] font-semibold text-slate-100 hover:bg-blue-400/[0.14] transition-colors"
            >
              <span>All Settings</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        )}

        {/* SUB-VIEW: BILLING (Real Plan Data Only) */}
        {subView === "billing" && (
          <div className="relative z-10 space-y-3">
            <div
              className="relative overflow-hidden rounded-[20px] p-4"
              style={{
                background: `linear-gradient(135deg, ${aura.c1} 0%, rgba(6, 6, 8, 0.94) 55%, ${aura.c2} 100%)`,
                boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.08)",
              }}
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-sky-100/85">
                  Cineaste {planDef.name}
                </span>
                <span className="rounded-full bg-white/95 px-2 py-0.5 text-[9px] font-extrabold text-[#020617] uppercase">
                  {isAuthenticated ? user.subscription?.status || "ACTIVE" : "GUEST"}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-1">
                <span className="text-2xl font-extrabold tracking-tight text-white">
                  ₹{planDef.price}
                </span>
                <span className="text-[11px] text-slate-300/65">/ month</span>
              </div>
              <div className="mt-1 text-[10.5px] text-slate-300/70">{planDef.tagline}</div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {planDef.features.slice(0, 4).map((perk) => (
                <span
                  key={perk}
                  className="inline-flex items-center gap-1 rounded-full bg-blue-400/[0.10] px-2.5 py-1 text-[10px] font-medium text-slate-200/90"
                >
                  <Check className="h-2.5 w-2.5 text-sky-300" />
                  {perk}
                </span>
              ))}
            </div>

            <Link
              href="/billing"
              onClick={onClose}
              className="flex w-full items-center justify-center rounded-full bg-white py-2 text-[12px] font-bold text-[#020617] hover:bg-slate-200 transition-colors"
            >
              Open Billing
            </Link>
          </div>
        )}

        {/* FOOTER RAIL: 4 RESTRAINED AURA ORBS + LOGOUT / SIGN IN */}
        <div className="relative z-10 mt-3.5 flex items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2" title="Glass Aura Tint">
            <div className="flex items-center gap-1.5">
              {PROFILE_AURAS.map((a) => {
                const picked = a.id === aura.id;
                return (
                  <button
                    key={a.id}
                    type="button"
                    aria-label={`${a.label} aura`}
                    onClick={() => onChangeAura(a)}
                    className="h-3.5 w-3.5 rounded-full transition-all duration-200 cursor-pointer"
                    style={{
                      background: a.dot,
                      transform: picked ? "scale(1.24)" : "scale(0.88)",
                      opacity: picked ? 1 : 0.45,
                      boxShadow: picked ? `0 0 12px ${a.dot}` : "none",
                    }}
                  />
                );
              })}
            </div>
            <span className="text-[10px] font-medium text-slate-400/70">{aura.label}</span>
          </div>

          {isAuthenticated ? (
            <div className="flex items-center gap-1">
              {confirmLogout && (
                <button
                  type="button"
                  aria-label="Cancel logout"
                  onClick={() => setConfirmLogout(false)}
                  className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-400/[0.10] text-slate-300/70 hover:text-white transition-colors cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
              <button
                type="button"
                data-testid="topnav-logout-btn"
                onClick={() => {
                  if (!confirmLogout) {
                    setConfirmLogout(true);
                  } else {
                    onClose();
                    void signOut();
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 cursor-pointer"
                style={{
                  background: confirmLogout
                    ? "rgba(225, 29, 72, 0.92)"
                    : "rgba(244, 63, 94, 0.14)",
                  color: confirmLogout ? "#FFFFFF" : "#FDA4AF",
                  boxShadow: confirmLogout ? "0 0 18px rgba(244,63,94,0.45)" : "none",
                }}
              >
                <LogOut className="h-3 w-3" />
                <span>{confirmLogout ? "Confirm?" : "Logout"}</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                data-testid="sidepanel-login-btn"
                onClick={() => {
                  onClose();
                  openAuthModal("signin");
                }}
                className="inline-flex items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#020617] hover:bg-slate-200 transition-colors cursor-pointer"
              >
                <LogIn className="h-3 w-3" />
                <span>Log In</span>
              </button>
              <button
                type="button"
                data-testid="sidepanel-signup-btn"
                onClick={() => {
                  onClose();
                  openAuthModal("signup");
                }}
                className="inline-flex items-center gap-1 rounded-full bg-blue-400/[0.10] px-2.5 py-1 text-[10.5px] font-semibold text-slate-200/85 hover:bg-blue-400/[0.18] hover:text-white transition-colors cursor-pointer"
                aria-label="Sign Up"
                title="Sign Up"
              >
                <UserPlus className="h-3 w-3" />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
