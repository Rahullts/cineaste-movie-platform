"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Camera, Check, Edit3, Film, Share2, X } from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useUser, CINEASTE_PLANS } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { getCompositeKey, getMediaDetailPath } from "@/lib/media-identity";
import {
  getMovieLanguageCode,
  getMovieLanguageLabel,
} from "@/lib/library-metadata";
import { cn, formatYear } from "@/lib/utils";
import type { Movie } from "@/types";

const GENRE_OPTIONS = [
  "Action", "Drama", "Comedy", "Sci-Fi", "Thriller", "Romance",
  "Horror", "Animation", "Documentary", "Crime", "Fantasy", "Mystery",
];

function imgProxy(path?: string | null, w: 342 | 500 | 1280 = 500): string | null {
  if (!path) return null;
  if (path.startsWith("http")) return path;
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `/api/image?path=${encodeURIComponent(clean)}&w=${w}`;
}

export default function ProfilePage() {
  const router = useRouter();
  const { user, isAuthenticated, updateProfile } = useUser();
  const library = useLibrary();

  const [displayName, setDisplayName] = React.useState(user.display_name || "");
  const [handle, setHandle] = React.useState(user.handle || "");
  const [bio, setBio] = React.useState(user.bio || "");
  const [avatarUrl, setAvatarUrl] = React.useState(user.avatar_url || "");
  const [favoriteGenres, setFavoriteGenres] = React.useState<string[]>(user.favorite_genres || []);
  const [editDrawerOpen, setEditDrawerOpen] = React.useState(false);
  const [hoveredFavIdx, setHoveredFavIdx] = React.useState<number | null>(null);
  const [activeMilestoneId, setActiveMilestoneId] = React.useState<string>("02");
  const [toast, setToast] = React.useState<string | null>(null);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((cur) => (cur === msg ? null : cur)), 2400);
  }, []);

  React.useEffect(() => {
    setDisplayName(user.display_name || "");
    setHandle(user.handle || "");
    setBio(user.bio || "");
    setAvatarUrl(user.avatar_url || "");
    setFavoriteGenres(user.favorite_genres || []);
  }, [user]);

  React.useEffect(() => {
    if (!editDrawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setEditDrawerOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editDrawerOpen]);

  const signatureBackdropUrl = React.useMemo(() => {
    const candidate =
      library.movies.find((m) => m.is_favorite && m.backdrop_path) ||
      library.movies.find((m) => m.backdrop_path);
    return imgProxy(candidate?.backdrop_path, 1280);
  }, [library.movies]);

  const favoriteFilms = React.useMemo(() => {
    const favs = library.movies.filter((m) => Boolean(m.is_favorite));
    if (favs.length >= 4) return favs.slice(0, 4);
    const rest = library.movies.filter((m) => !m.is_favorite);
    return [...favs, ...rest].slice(0, 4);
  }, [library.movies]);

  const libraryLanguages = React.useMemo(() => {
    const counts = new Map<string, number>();
    for (const m of library.movies) {
      const label = getMovieLanguageLabel(getMovieLanguageCode(m));
      if (label) counts.set(label, (counts.get(label) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
  }, [library.movies]);

  const totalSaved = library.movies.filter(
    (m) => m.status === "want" || m.status === "watching" || !m.status
  ).length;
  const watchedFilms = library.movies.filter((m) => m.status === "watched");
  const totalWatched = watchedFilms.length;
  const totalFavorites = library.movies.filter((m) => Boolean(m.is_favorite)).length;
  const totalCollections = library.collections.length;
  const totalMinutes = watchedFilms.reduce(
    (acc, m) => acc + (typeof m.runtime === "number" && m.runtime > 0 ? m.runtime : 0),
    0
  );
  const totalHours = Math.round(totalMinutes / 60);

  const milestones = React.useMemo(
    () => [
      {
        id: "01",
        title: "First Screening",
        ratio: `${Math.min(totalWatched, 1)} / 1`,
        unlocked: totalWatched >= 1,
        story: "Logged your inaugural watched title into the Cinéaste vault — the projector is warm.",
      },
      {
        id: "02",
        title: "Vault Regular",
        ratio: `${Math.min(totalWatched, 10)} / 10`,
        unlocked: totalWatched >= 10,
        story: `${totalWatched} of 10 completed screenings logged toward your Vault Regular seal.`,
      },
      {
        id: "03",
        title: "Archivist",
        ratio: `${Math.min(totalCollections, 1)} / 1`,
        unlocked: totalCollections >= 1,
        story: "Curate your first custom film collection to earn the Archivist emblem.",
      },
      {
        id: "04",
        title: "Cinephile",
        ratio: `${Math.min(totalWatched, 50)} / 50`,
        unlocked: totalWatched >= 50,
        story: "50 films and series watched and remembered across world and regional cinema.",
      },
      {
        id: "05",
        title: "Centurion",
        ratio: `${Math.min(totalWatched, 100)} / 100`,
        unlocked: totalWatched >= 100,
        story: "100 titles cataloged in memory — a permanent century of cinema.",
      },
    ],
    [totalWatched, totalCollections]
  );

  const unlockedCount = milestones.filter((m) => m.unlocked).length;
  const activeMilestone = milestones.find((m) => m.id === activeMilestoneId) || milestones[0];
  const progressPct = Math.round((unlockedCount / milestones.length) * 100);

  const handleToggleGenre = async (genre: string) => {
    const next = favoriteGenres.includes(genre)
      ? favoriteGenres.filter((g) => g !== genre)
      : [...favoriteGenres, genre];
    setFavoriteGenres(next);
    const res = await updateProfile({ favorite_genres: next });
    if (res && !res.ok) {
      showToast(res.error || "Unable to update taste DNA.");
    } else {
      showToast(`Taste DNA updated (${genre})`);
    }
  };

  const handleAvatarFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setAvatarUrl(reader.result);
    };
    reader.readAsDataURL(file);

    const supabase = getBrowserClient();
    if (supabase && isSupabaseConfigured && user.id && !user.id.startsWith("guest-")) {
      try {
        const fileExt = file.name.split(".").pop() || "jpg";
        const filePath = `${user.id}/${Date.now()}.${fileExt}`;
        const { error: uploadErr } = await supabase.storage
          .from("avatars")
          .upload(filePath, file, { upsert: true });
        if (!uploadErr) {
          const {
            data: { publicUrl },
          } = supabase.storage.from("avatars").getPublicUrl(filePath);
          if (publicUrl) {
            setAvatarUrl(publicUrl);
            await updateProfile({ avatar_url: publicUrl });
          }
        }
      } catch {}
    }
    showToast("Avatar updated");
  };

  const handleSaveIdentity = async (patch: {
    display_name: string;
    handle: string;
    bio: string;
    avatar_url: string;
  }) => {
    setSaveError(null);
    const res = await updateProfile({
      display_name: patch.display_name,
      handle: patch.handle.toLowerCase().replace(/[^a-z0-9_]/g, ""),
      bio: patch.bio,
      avatar_url: patch.avatar_url,
      favorite_genres: favoriteGenres,
    });
    if (res && !res.ok) {
      setSaveError(res.error || "Unable to save profile changes.");
      return;
    }
    setDisplayName(patch.display_name);
    setHandle(patch.handle);
    setBio(patch.bio);
    setAvatarUrl(patch.avatar_url);
    setEditDrawerOpen(false);
    showToast("Collector identity saved");
  };

  const handleShareProfile = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "";
    try {
      if (navigator.share) {
        await navigator.share({ title: `${displayName || "Cinéaste"} Profile`, url });
      } else {
        await navigator.clipboard.writeText(url);
      }
      showToast("Profile link copied");
    } catch {}
  };

  const planInfo = CINEASTE_PLANS[user.subscription.plan] || CINEASTE_PLANS.free;
  const userInitials = (displayName || user.email || "C").slice(0, 1).toUpperCase();

  return (
    <AppShell>
      <div className="pb-28">
        {/* Floating Account Capsule Switcher */}
        <div className="flex justify-center pt-6 pb-4">
          <nav
            aria-label="Account Views"
            className="inline-flex items-center rounded-full bg-card/90 p-1 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.85)]"
          >
            {[
              { href: "/profile", label: "My Profile", active: true },
              { href: "/settings", label: "Settings", active: false },
              { href: "/billing", label: "Plans & Billing", active: false },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-4 sm:px-5 py-1.5 text-xs font-semibold transition-all",
                  item.active
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* 1. ATMOSPHERIC COLLECTOR MASTHEAD */}
        <section className="relative overflow-hidden py-10 sm:py-14">
          {signatureBackdropUrl && (
            <div className="pointer-events-none absolute inset-0 rounded-[32px] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={signatureBackdropUrl}
                alt=""
                aria-hidden="true"
                className="h-full w-full object-cover opacity-25 scale-105"
              />
              <div
                className="absolute inset-0"
                style={{
                  background:
                    "radial-gradient(ellipse 80% 70% at 50% 25%, transparent 0%, #10120F 85%), linear-gradient(180deg, rgba(16,18,15,0.4) 0%, #10120F 100%)",
                }}
              />
            </div>
          )}

          <div className="relative z-10 mx-auto max-w-6xl px-4 sm:px-6 flex flex-col md:flex-row md:items-end justify-between gap-8">
            <div className="flex flex-col sm:flex-row sm:items-center gap-6">
              <button
                type="button"
                onClick={() => avatarInputRef.current?.click()}
                aria-label="Upload avatar"
                className="group relative h-24 w-24 sm:h-28 sm:w-28 shrink-0 rounded-full overflow-hidden bg-card flex items-center justify-center shadow-[0_24px_60px_-14px_rgba(0,0,0,0.95)] transition-transform duration-300 hover:scale-[1.03] cursor-pointer"
              >
                {avatarUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={avatarUrl} alt={displayName} className="h-full w-full object-cover" />
                ) : (
                  <span className="font-heading text-4xl font-bold text-brand">{userInitials}</span>
                )}
                <span className="absolute inset-0 flex items-center justify-center bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity text-white">
                  <Camera className="h-5 w-5" />
                </span>
              </button>
              <input
                ref={avatarInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handleAvatarFile}
              />

              <div className="space-y-2 min-w-0">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-heading text-3xl sm:text-5xl font-bold tracking-tight text-foreground leading-none truncate">
                    {displayName || "Film Enthusiast"}
                  </h1>
                  <span
                    className={cn(
                      "rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em]",
                      user.subscription.plan === "free"
                        ? "bg-elevated text-foreground"
                        : "bg-brand text-brand-foreground"
                    )}
                  >
                    {planInfo.name} Tier
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                  <span>@{handle || "guest"}</span>
                  {user.email && (
                    <>
                      <span>·</span>
                      <span>{user.email}</span>
                    </>
                  )}
                  <span>·</span>
                  <span>
                    {isAuthenticated && user.member_since
                      ? `Member since ${user.member_since}`
                      : "Local Guest Mode"}
                  </span>
                </div>

                {bio && (
                  <p className="font-heading italic text-lg sm:text-xl text-text-secondary pt-1 max-w-xl">
                    &ldquo;{bio}&rdquo;
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setEditDrawerOpen(true)}
                className="inline-flex items-center gap-2 rounded-full bg-foreground text-background px-5 py-2.5 text-xs font-bold hover:opacity-90 transition cursor-pointer"
              >
                <Edit3 className="h-3.5 w-3.5" />
                <span>Edit Identity</span>
              </button>
              <button
                type="button"
                onClick={handleShareProfile}
                className="inline-flex items-center gap-2 rounded-full bg-card hover:bg-elevated px-4 py-2.5 text-xs font-semibold text-foreground transition cursor-pointer"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span>Share</span>
              </button>
              <Link
                href="/billing"
                className="inline-flex items-center gap-1.5 rounded-full bg-brand/15 hover:bg-brand/25 px-4 py-2.5 text-xs font-semibold text-brand transition"
              >
                <span>Billing Pass</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </section>

        <div className="mx-auto max-w-6xl px-4 sm:px-6 space-y-14 sm:space-y-16">
          {/* 2. OPEN FLOATING METRICS BAR (ZERO CARDS, ZERO BORDERS) */}
          <section className="grid grid-cols-2 sm:grid-cols-5 gap-6 py-2">
            {[
              { num: String(totalWatched).padStart(2, "0"), label: "Watched" },
              { num: String(totalSaved).padStart(2, "0"), label: "Saved" },
              { num: String(totalFavorites).padStart(2, "0"), label: "Favorites" },
              { num: String(totalCollections).padStart(2, "0"), label: "Collections" },
              { num: `${totalHours}h`, label: "Screen Time" },
            ].map((m) => (
              <div key={m.label}>
                <div className="font-heading text-4xl sm:text-5xl font-bold tracking-tight text-foreground tabular-nums leading-none">
                  {m.num}
                </div>
                <div className="mt-1.5 text-[11px] uppercase tracking-[0.18em] text-muted-foreground">
                  {m.label}
                </div>
              </div>
            ))}
          </section>

          {/* 3. SIGNATURE FAVORITES FAN + CURATOR TASTE DNA */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
            <div className="lg:col-span-7 space-y-5">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
                  Signature Favorites
                </div>
                <h2 className="font-heading mt-1 text-2xl font-bold text-foreground">
                  {favoriteFilms.length > 0
                    ? "Titles That Define Your Vault"
                    : "Save Favorites to Stage Your Fan"}
                </h2>
              </div>

              {favoriteFilms.length === 0 ? (
                <div className="rounded-[24px] bg-card/70 p-8 text-xs sm:text-sm text-muted-foreground flex items-center justify-between gap-4">
                  <span>Heart titles across Discover or My Library to feature them here.</span>
                  <Link
                    href="/discover"
                    className="rounded-full bg-foreground text-background px-4 py-2 text-xs font-semibold shrink-0"
                  >
                    Explore
                  </Link>
                </div>
              ) : (
                <div
                  className="relative flex items-center justify-center sm:justify-start h-[280px] sm:h-[310px]"
                  onMouseLeave={() => setHoveredFavIdx(null)}
                >
                  {favoriteFilms.map((film: Movie, idx) => {
                    const poster = imgProxy(film.poster_path, 342);
                    const isHovered = hoveredFavIdx === idx;
                    const rot = (idx - (favoriteFilms.length - 1) / 2) * 4.5;
                    const yr = formatYear(film.release_date || film.first_air_date);
                    return (
                      <button
                        key={getCompositeKey(film)}
                        type="button"
                        onMouseEnter={() => setHoveredFavIdx(idx)}
                        onClick={() => router.push(getMediaDetailPath(film))}
                        className="absolute w-[140px] sm:w-[166px] aspect-[2/3] rounded-[20px] overflow-hidden cursor-pointer transition-all duration-300 ease-out bg-card text-left"
                        style={{
                          left: `${idx * 86}px`,
                          transform: isHovered
                            ? "translateY(-16px) scale(1.08) rotate(0deg)"
                            : `translateY(${Math.abs(idx - (favoriteFilms.length - 1) / 2) * 8}px) rotate(${rot}deg)`,
                          zIndex: isHovered ? 40 : 10 + idx,
                          boxShadow: isHovered
                            ? "0 28px 60px -14px rgba(0,0,0,0.96), 0 0 36px -10px rgba(0,200,120,0.35)"
                            : "0 20px 44px -16px rgba(0,0,0,0.92)",
                        }}
                      >
                        {poster ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={poster} alt={film.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full w-full flex-col justify-between p-3 text-foreground">
                            <Film className="h-4 w-4 text-muted-foreground" />
                            <span className="font-heading text-xs font-bold line-clamp-2">{film.title}</span>
                          </div>
                        )}
                        <div
                          className={cn(
                            "absolute inset-x-0 bottom-0 p-3 transition-opacity duration-200",
                            isHovered ? "opacity-100" : "opacity-0"
                          )}
                          style={{
                            background: "linear-gradient(180deg, transparent 0%, rgba(16,18,15,0.95) 100%)",
                          }}
                        >
                          <div className="font-heading text-xs font-bold text-foreground truncate">{film.title}</div>
                          <div className="text-[10px] text-muted-foreground">
                            {yr !== "--" ? yr : ""}
                            {typeof film.rating === "number" && film.rating > 0 ? (
                              <span className="text-brand font-semibold"> · {film.rating}/10</span>
                            ) : null}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="lg:col-span-5 space-y-7">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Curator Taste DNA
                  </span>
                  <span className="text-xs font-semibold text-brand tabular-nums">
                    {favoriteGenres.length} selected
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {GENRE_OPTIONS.map((g) => {
                    const active = favoriteGenres.includes(g);
                    return (
                      <button
                        key={g}
                        type="button"
                        aria-pressed={active}
                        onClick={() => void handleToggleGenre(g)}
                        className={cn(
                          "rounded-full px-3.5 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer",
                          active
                            ? "bg-brand text-brand-foreground shadow-[0_0_20px_-6px_rgba(0,200,120,0.65)]"
                            : "bg-card text-muted-foreground hover:text-foreground hover:bg-elevated"
                        )}
                      >
                        {g}
                      </button>
                    );
                  })}
                </div>
              </div>

              {libraryLanguages.length > 0 && (
                <div className="space-y-3">
                  <span className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                    Archive Languages
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {libraryLanguages.map(([lang, count]) => (
                      <span
                        key={lang}
                        className="rounded-full bg-elevated px-3.5 py-1.5 text-xs font-medium text-foreground"
                      >
                        {lang} <span className="text-[10.5px] text-brand ml-1 tabular-nums">{count}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* 4. 35MM LUMINOUS MILESTONE REEL */}
          <section className="space-y-7 pt-2">
            <div className="flex items-end justify-between gap-4">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
                  35mm Progression Reel
                </div>
                <h2 className="font-heading mt-1 text-2xl font-bold text-foreground">
                  Cinema Milestones
                </h2>
              </div>
              <span className="text-xs font-semibold text-muted-foreground tabular-nums">
                {unlockedCount} / {milestones.length} Unlocked
              </span>
            </div>

            <div className="relative pt-4 pb-2">
              <div
                aria-hidden="true"
                className="absolute left-6 right-6 top-[30px] h-[2px] rounded-full bg-elevated"
              >
                <div
                  className="h-full rounded-full bg-brand transition-all duration-500 shadow-[0_0_14px_rgba(0,200,120,0.75)]"
                  style={{ width: `${Math.max(6, progressPct)}%` }}
                />
              </div>

              <div className="relative z-10 grid grid-cols-5 gap-2">
                {milestones.map((m) => {
                  const selected = activeMilestoneId === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onMouseEnter={() => setActiveMilestoneId(m.id)}
                      onClick={() => setActiveMilestoneId(m.id)}
                      className="flex flex-col items-center text-center gap-3 focus:outline-none cursor-pointer"
                    >
                      <span
                        className={cn(
                          "flex h-8 w-8 items-center justify-center rounded-full text-[11px] font-bold transition-all duration-300",
                          m.unlocked
                            ? "bg-brand text-brand-foreground shadow-[0_0_20px_-4px_rgba(0,200,120,0.8)]"
                            : selected
                              ? "bg-foreground text-background scale-110"
                              : "bg-card text-muted-foreground"
                        )}
                      >
                        {m.unlocked ? <Check className="h-3.5 w-3.5" /> : m.id}
                      </span>
                      <div className="space-y-0.5">
                        <div
                          className={cn(
                            "text-[11px] sm:text-xs font-semibold transition-colors",
                            selected ? "text-foreground" : "text-muted-foreground"
                          )}
                        >
                          {m.title}
                        </div>
                        <div className="text-[10px] text-muted-foreground/75 tabular-nums">{m.ratio}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="max-w-2xl">
              <div className="text-xs font-semibold text-brand tabular-nums">
                {activeMilestone.id} · {activeMilestone.title} ({activeMilestone.ratio})
              </div>
              <p className="mt-1 text-sm text-text-secondary leading-relaxed">
                {activeMilestone.story}
              </p>
            </div>
          </section>
        </div>

        {/* Borderless Edit Identity Slide-Over Drawer */}
        {editDrawerOpen && (
          <EditIdentityDrawer
            displayName={displayName}
            handle={handle}
            bio={bio}
            avatarUrl={avatarUrl}
            saveError={saveError}
            onClose={() => setEditDrawerOpen(false)}
            onSave={(patch) => void handleSaveIdentity(patch)}
          />
        )}

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 rounded-full bg-brand text-brand-foreground px-5 py-2.5 text-xs font-bold shadow-2xl"
          >
            {toast}
          </div>
        )}
      </div>
    </AppShell>
  );
}

function EditIdentityDrawer({
  displayName: initName,
  handle: initHandle,
  bio: initBio,
  avatarUrl: initAvatar,
  saveError,
  onClose,
  onSave,
}: {
  displayName: string;
  handle: string;
  bio: string;
  avatarUrl: string;
  saveError: string | null;
  onClose: () => void;
  onSave: (patch: { display_name: string; handle: string; bio: string; avatar_url: string }) => void;
}) {
  const [name, setName] = React.useState(initName);
  const [hdl, setHdl] = React.useState(initHandle);
  const [statement, setStatement] = React.useState(initBio);
  const [avatar, setAvatar] = React.useState(initAvatar);
  const fileRef = React.useRef<HTMLInputElement>(null);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-sm"
      onClick={onClose}
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          onSave({
            display_name: name.trim() || initName,
            handle: hdl.replace(/^@/, "").trim() || initHandle,
            bio: statement.trim().slice(0, 160),
            avatar_url: avatar,
          });
        }}
        className="w-full max-w-md h-full overflow-y-auto no-scrollbar bg-card/95 backdrop-blur-xl p-6 sm:p-8 flex flex-col justify-between gap-6 shadow-2xl"
      >
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="font-heading text-xl font-bold text-foreground">Edit Identity</h2>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full bg-elevated overflow-hidden font-heading text-2xl font-bold text-brand">
              {avatar ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={avatar} alt="" className="h-full w-full object-cover" />
              ) : (
                (name[0] || "C").toUpperCase()
              )}
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-full bg-elevated px-4 py-2 text-xs font-semibold text-foreground cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5" />
              <span>Upload Photo</span>
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (!f) return;
                const r = new FileReader();
                r.onload = () => setAvatar(String(r.result || ""));
                r.readAsDataURL(f);
              }}
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-name" className="block text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              Display Name
            </label>
            <input
              id="edit-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-2xl bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="edit-handle" className="block text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              Handle
            </label>
            <input
              id="edit-handle"
              type="text"
              required
              value={hdl}
              onChange={(e) => setHdl(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
              className="w-full rounded-2xl bg-background px-4 py-3 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-brand"
            />
          </div>

          <div className="space-y-2">
            <div className="flex justify-between text-[10.5px] uppercase tracking-[0.16em] text-muted-foreground">
              <label htmlFor="edit-bio">Curator Statement</label>
              <span className="tabular-nums">{statement.length} / 160</span>
            </div>
            <textarea
              id="edit-bio"
              rows={3}
              maxLength={160}
              value={statement}
              onChange={(e) => setStatement(e.target.value)}
              className="w-full rounded-2xl bg-background p-4 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-brand resize-none"
            />
          </div>

          {saveError && <p className="text-xs text-rose-400">{saveError}</p>}
        </div>

        <div className="flex items-center gap-3 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-full bg-elevated py-3 text-xs font-semibold text-muted-foreground hover:text-foreground cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="flex-1 rounded-full bg-brand text-brand-foreground py-3 text-xs font-bold cursor-pointer"
          >
            Save Identity
          </button>
        </div>
      </form>
    </div>
  );
}
