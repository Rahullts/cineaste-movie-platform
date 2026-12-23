"use client";

import * as React from "react";
import Link from "next/link";
import {
  Film,
  Bookmark,
  CheckCircle2,
  Heart,
  FolderHeart,
  Clock,
  Camera,
  Trophy,
  TrendingUp,
  Crown,
  CreditCard,
  ArrowRight,
  Save,
  Check,
  Settings as SettingsIcon,
  ShieldCheck,
  Share2,
  Sparkles,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useUser, CINEASTE_PLANS } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { getBillingMandateStorageKey } from "@/lib/library-storage";
import { getBrowserClient, isSupabaseConfigured } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

const GENRE_OPTIONS = [
  "Action",
  "Drama",
  "Comedy",
  "Sci-Fi",
  "Thriller",
  "Romance",
  "Horror",
  "Animation",
  "Documentary",
  "Crime",
  "Fantasy",
  "Mystery",
];

export default function ProfilePage() {
  const { user, isAuthenticated, updateProfile } = useUser();
  const library = useLibrary();

  const [displayName, setDisplayName] = React.useState(user.display_name || "");
  const [handle, setHandle] = React.useState(user.handle || "");
  const [bio, setBio] = React.useState(user.bio || "");
  const [avatarUrl, setAvatarUrl] = React.useState(user.avatar_url || "");
  const [favoriteGenres, setFavoriteGenres] = React.useState<string[]>(
    user.favorite_genres || []
  );
  const [isSavedNotice, setIsSavedNotice] = React.useState(false);
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const [shareCopied, setShareCopied] = React.useState(false);
  const [mandateInfo, setMandateInfo] = React.useState<any>(null);

  const handleShareProfile = async () => {
    const url = typeof window !== "undefined" ? window.location.href : "https://cineaste-cinema.onrender.com/profile";
    try {
      if (navigator.share) {
        await navigator.share({ title: `${displayName || "Cineaste"} Profile`, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 1800);
    } catch {}
  };

  React.useEffect(() => {
    setDisplayName(user.display_name || "");
    setHandle(user.handle || "");
    setBio(user.bio || "");
    setAvatarUrl(user.avatar_url || "");
    setFavoriteGenres(user.favorite_genres || []);
  }, [user]);

  React.useEffect(() => {
    const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
    try {
      const localRaw = localStorage.getItem(getBillingMandateStorageKey(uid));
      if (localRaw) setMandateInfo(JSON.parse(localRaw));
    } catch {}
    if (isAuthenticated) {
      fetch("/api/billing/authorize")
        .then((r) => r.json())
        .then((d) => {
          if (d?.mandate) setMandateInfo(d.mandate);
        })
        .catch(() => {});
    }
  }, [isAuthenticated, user.id]);

  // Atmospheric header backdrop pulled cleanly from user's favorite / highest-rated watched film
  const signatureBackdropUrl = React.useMemo(() => {
    const candidate =
      library.movies.find((m) => m.is_favorite && m.backdrop_path) ||
      library.movies.find((m) => m.backdrop_path);
    return candidate?.backdrop_path
      ? `/api/image?path=${encodeURIComponent(candidate.backdrop_path)}&w=1280`
      : null;
  }, [library.movies]);

  const totalSaved = library.movies.filter(
    (m) => m.status === "want" || m.status === "watching" || !m.status
  ).length;
  const watchedFilms = library.movies.filter((m) => m.status === "watched");
  const totalWatched = watchedFilms.length;
  const totalFavorites = library.movies.filter((m) => Boolean(m.is_favorite)).length;
  const totalCollections = library.collections.length;
  const watchedWithRuntime = watchedFilms.filter(
    (m) => typeof m.runtime === "number" && m.runtime > 0
  );
  const totalMinutes = watchedWithRuntime.reduce((acc, m) => acc + (m.runtime || 0), 0);
  const totalHours = Math.round(totalMinutes / 60);

  const achievements = [
    {
      id: "first_film",
      label: "First Screening",
      desc: "Logged your inaugural watched film",
      icon: Film,
      unlocked: totalWatched >= 1,
      progress: Math.min(100, (totalWatched / 1) * 100),
      metric: `${Math.min(totalWatched, 1)} / 1`,
    },
    {
      id: "getting_into_it",
      label: "Vault Regular",
      desc: "10 completed screenings",
      icon: TrendingUp,
      unlocked: totalWatched >= 10,
      progress: Math.min(100, (totalWatched / 10) * 100),
      metric: `${Math.min(totalWatched, 10)} / 10`,
    },
    {
      id: "curator",
      label: "Archivist",
      desc: "Curated a custom film collection",
      icon: FolderHeart,
      unlocked: totalCollections >= 1,
      progress: Math.min(100, (totalCollections / 1) * 100),
      metric: `${Math.min(totalCollections, 1)} / 1`,
    },
    {
      id: "cinephile",
      label: "Cinephile",
      desc: "50 films watched & remembered",
      icon: Trophy,
      unlocked: totalWatched >= 50,
      progress: Math.min(100, (totalWatched / 50) * 100),
      metric: `${Math.min(totalWatched, 50)} / 50`,
    },
    {
      id: "centurion",
      label: "Centurion",
      desc: "100 films cataloged in memory",
      icon: Crown,
      unlocked: totalWatched >= 100,
      progress: Math.min(100, (totalWatched / 100) * 100),
      metric: `${Math.min(totalWatched, 100)} / 100`,
    },
  ];

  const handleToggleGenre = (genre: string) => {
    setFavoriteGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre]
    );
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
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
          if (publicUrl) setAvatarUrl(publicUrl);
        }
      } catch (err) {
        console.warn("Avatar bucket upload fallback:", err);
      }
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaveError(null);
    const res = await updateProfile({
      display_name: displayName.trim(),
      handle: handle.trim().toLowerCase().replace(/[^a-z0-9_]/g, ""),
      bio: bio.trim(),
      avatar_url: avatarUrl,
      favorite_genres: favoriteGenres,
    });
    if (res && !res.ok) {
      setSaveError(res.error || "Unable to save profile changes.");
      return;
    }
    setIsSavedNotice(true);
    setTimeout(() => setIsSavedNotice(false), 2600);
  };

  const planInfo = CINEASTE_PLANS[user.subscription.plan] || CINEASTE_PLANS.free;
  const userInitials = (displayName || user.email || "U").slice(0, 1).toUpperCase();
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <AppShell>
      <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 pb-32 space-y-8">
        {/* 1. Atmospheric Cinema Profile Stage (Seamless Borderless Backdrop Hero) */}
        <section
          aria-label="Collector Identity"
          className="relative overflow-hidden rounded-3xl bg-card/85 cinema-surface-soft mt-3 p-6 sm:p-8 lg:p-10"
        >
          {signatureBackdropUrl ? (
            <>
              <img
                src={signatureBackdropUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 w-full h-full object-cover opacity-30 saturate-110 pointer-events-none"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 pointer-events-none"
                style={{
                  background:
                    "linear-gradient(125deg, color-mix(in srgb, var(--surface) 94%, transparent) 12%, color-mix(in srgb, var(--surface) 76%, transparent) 55%, color-mix(in srgb, var(--surface) 92%, transparent) 100%)",
                }}
              />
            </>
          ) : (
            <div
              aria-hidden="true"
              className="absolute -top-24 right-0 w-96 h-96 rounded-full bg-primary/15 blur-[120px] pointer-events-none"
            />
          )}

          <div className="relative z-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="flex flex-col sm:flex-row items-center sm:items-end gap-5 text-center sm:text-left">
              {/* Avatar with quick upload */}
              <div className="relative shrink-0">
                <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full overflow-hidden bg-elevated grid place-items-center text-3xl font-heading font-bold text-foreground shadow-2xl">
                  {avatarUrl ? (
                    <img
                      src={avatarUrl}
                      alt={displayName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    userInitials
                  )}
                </div>
                <label
                  htmlFor="avatar-upload"
                  title="Update avatar"
                  className="absolute bottom-0 right-0 w-9 h-9 rounded-full bg-primary text-primary-foreground grid place-items-center cursor-pointer shadow-lg hover:scale-105 active:scale-95 transition"
                >
                  <Camera className="w-4 h-4" />
                  <input
                    id="avatar-upload"
                    type="file"
                    accept="image/*"
                    onChange={handleAvatarChange}
                    className="sr-only"
                  />
                </label>
              </div>

              <div className="space-y-1.5 min-w-0">
                <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                    Cinema Collector
                  </span>
                  <Link
                    href="/billing"
                    className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary text-primary-foreground shadow-sm"
                  >
                    {planInfo.name} Tier
                  </Link>
                </div>

                <h1 className="font-heading text-2xl sm:text-4xl font-bold tracking-tight text-foreground truncate">
                  {displayName || "Film Enthusiast"}
                </h1>

                <p className="text-xs sm:text-sm text-muted-foreground">
                  @{handle || "guest"}
                  {user.email ? ` • ${user.email}` : " • Local Guest Mode"}
                  {isAuthenticated && user.member_since
                    ? ` • Member since ${user.member_since}`
                    : !isAuthenticated
                    ? " • Sign in to sync across devices"
                    : ""}
                </p>

                {bio && (
                  <p className="font-editorial italic text-sm sm:text-base text-foreground/90 pt-1 max-w-xl">
                    &ldquo;{bio}&rdquo;
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={handleShareProfile}
                aria-label={shareCopied ? "Profile link copied" : "Share profile"}
                title={shareCopied ? "Link copied" : "Share profile"}
                className="h-10 w-10 rounded-full bg-secondary/85 hover:bg-secondary text-foreground grid place-items-center transition cursor-pointer shrink-0"
              >
                {shareCopied ? <Check className="w-4 h-4 text-primary" /> : <Share2 className="w-4 h-4" />}
              </button>
              <Link
                href="/settings"
                className="h-10 px-4 rounded-full bg-secondary/85 hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center gap-2 transition"
              >
                <SettingsIcon className="w-3.5 h-3.5 text-primary" />
                <span>Settings</span>
              </Link>
              <Link
                href="/billing"
                className="h-10 px-4 rounded-full bg-primary text-primary-foreground text-xs font-semibold inline-flex items-center gap-2 hover:brightness-110 transition shadow-sm"
              >
                <CreditCard className="w-3.5 h-3.5" />
                <span>Plans &amp; Billing</span>
              </Link>
            </div>
          </div>

          {/* Sleek Borderless Live Metrics Strip */}
          <div className="relative z-10 grid grid-cols-2 sm:grid-cols-5 gap-3 mt-7 pt-6">
            {[
              { icon: CheckCircle2, label: "Watched", val: totalWatched, accent: "text-primary" },
              { icon: Bookmark, label: "Saved", val: totalSaved, accent: "text-indigo-400" },
              { icon: Heart, label: "Favorites", val: totalFavorites, accent: "text-rose-400" },
              { icon: FolderHeart, label: "Collections", val: totalCollections, accent: "text-cyan-400" },
              {
                icon: Clock,
                label: "Screen Time",
                val: totalMinutes > 0 ? `${totalHours}h` : watchedFilms.length > 0 ? "Calculating" : "0h",
                accent: "text-foreground",
              },
            ].map((stat) => {
              const Icon = stat.icon;
              return (
                <div
                  key={stat.label}
                  className={cn(
                    "px-4 py-3 rounded-2xl bg-background/55 backdrop-blur-md space-y-0.5",
                    stat.label === "Screen Time" && "col-span-2 sm:col-span-1"
                  )}
                >
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    <Icon className={cn("w-3.5 h-3.5", stat.accent)} />
                    <span>{stat.label}</span>
                  </div>
                  <p className="font-heading text-xl font-bold text-foreground tabular-nums">
                    {stat.val}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 2. Two-Column Editorial Profile Editor & Membership / Milestones Studio */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
          {/* Left: Clean Accessible Identity Form */}
          <form
            onSubmit={handleSave}
            aria-labelledby="profile-editor-heading"
            className="lg:col-span-7 p-6 sm:p-8 rounded-3xl bg-card/85 cinema-surface-soft border-0 space-y-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 id="profile-editor-heading" className="font-heading text-lg sm:text-xl font-bold text-foreground">
                  Public Collector Identity
                </h2>
                <p className="text-xs text-muted-foreground">
                  {isAuthenticated
                    ? "Synced with your Cineaste profile and personalized feed recommendations."
                    : "Stored locally in Guest Mode until you sign in to sync across devices."}
                </p>
              </div>
              {isSavedNotice && (
                <span
                  role="status"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-primary/15 px-3 py-1 rounded-full"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.75]" />
                  <span>Saved</span>
                </span>
              )}
              {saveError && (
                <span role="alert" className="text-xs font-medium text-rose-400 bg-rose-500/15 px-3 py-1 rounded-full">
                  {saveError}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="profile-display-name" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                  Display Name
                </label>
                <input
                  id="profile-display-name"
                  name="display_name"
                  type="text"
                  autoComplete="name"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your display name"
                  className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="profile-handle" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                  Username / Handle
                </label>
                <div className="flex items-center rounded-2xl bg-elevated border-0 px-3.5 focus-within:ring-2 focus-within:ring-primary/40">
                  <span className="text-muted-foreground text-sm select-none">@</span>
                  <input
                    id="profile-handle"
                    name="handle"
                    type="text"
                    autoComplete="username"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={handle}
                    onChange={(e) =>
                      setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""))
                    }
                    placeholder="username"
                    className="flex-1 h-11 px-1 bg-transparent text-sm text-foreground outline-none border-0"
                  />
                </div>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="profile-bio" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block">
                Cinema Bio &amp; Curator Statement
              </label>
              <textarea
                id="profile-bio"
                name="bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="A note about favorite movements, directors, or cinema memories…"
                rows={3}
                className="w-full rounded-2xl bg-elevated border-0 p-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40 resize-y"
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Signature Taste Genres
                </span>
                <span className="text-xs font-semibold text-primary">
                  {favoriteGenres.length} selected
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {GENRE_OPTIONS.map((genre) => {
                  const isSelected = favoriteGenres.includes(genre);
                  return (
                    <button
                      key={genre}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleToggleGenre(genre)}
                      className={cn(
                        "min-h-[38px] px-3.5 py-1.5 rounded-full text-xs font-semibold border-0 transition cursor-pointer",
                        isSelected
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "bg-secondary/70 text-muted-foreground hover:text-foreground hover:bg-secondary"
                      )}
                    >
                      {genre}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                className="h-11 px-6 rounded-full bg-primary text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center gap-2 hover:brightness-110 active:scale-[0.98] transition shadow-md cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>Save Profile Changes</span>
              </button>
            </div>
          </form>

          {/* Right: Vault Tier, Mandate Verification Status & Milestones */}
          <div className="lg:col-span-5 space-y-6">
            {/* Membership Status */}
            <div className="p-6 rounded-3xl bg-card/85 cinema-surface-soft border-0 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-2xl bg-primary/15 text-primary grid place-items-center shrink-0">
                    <Sparkles className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-heading font-bold text-sm text-foreground">
                      Membership
                    </h3>
                    <p className="text-[11px] text-muted-foreground">Current plan &amp; billing</p>
                  </div>
                </div>
                <span className="text-[10px] font-semibold tracking-wider px-2.5 py-0.5 rounded-full bg-primary/15 text-primary uppercase">
                  {user.subscription.status}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-elevated/75 space-y-2">
                <div className="flex items-baseline justify-between">
                  <span className="font-heading font-bold text-lg text-foreground">
                    {planInfo.name} Plan
                  </span>
                  <span className="text-xs font-semibold text-primary tabular-nums">
                    ₹{planInfo.price}/mo
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{planInfo.tagline}</p>

                <div className="pt-2 flex items-center gap-2 text-xs">
                  <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
                  <span className="text-foreground/90 truncate">
                    {mandateInfo?.mandate_status === "authorized"
                      ? `Payment method saved (${mandateInfo.method === "upi" ? mandateInfo.upi_vpa : `${mandateInfo.bank_name} ••••${mandateInfo.account_last4}`})`
                      : "Standard free membership"}
                  </span>
                </div>
              </div>

              <Link
                href="/billing"
                className="w-full h-11 rounded-full bg-secondary hover:bg-accent text-foreground text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition"
              >
                <span>Manage Plans &amp; Billing</span>
                <ArrowRight className="w-4 h-4 text-primary" />
              </Link>
            </div>

            {/* Milestones Tracker with Live Progress Bars */}
            <div className="p-6 rounded-3xl bg-card/85 cinema-surface-soft border-0 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <span className="w-9 h-9 rounded-2xl bg-elevated text-foreground grid place-items-center shrink-0">
                    <Trophy className="w-4 h-4" />
                  </span>
                  <div>
                    <h3 className="font-heading font-bold text-sm text-foreground">Cinema Milestones</h3>
                    <p className="text-[11px] text-muted-foreground">Personal screening progression</p>
                  </div>
                </div>
                <span className="text-xs font-bold tabular-nums text-primary">
                  {unlockedCount} / {achievements.length}
                </span>
              </div>

              <div className="space-y-3">
                {achievements.map((ach) => {
                  const Icon = ach.icon;
                  return (
                    <div
                      key={ach.id}
                      className={cn(
                        "p-3.5 rounded-2xl space-y-2 transition",
                        ach.unlocked ? "bg-primary/12" : "bg-elevated/60 opacity-80"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={cn(
                            "w-8 h-8 rounded-xl grid place-items-center shrink-0",
                            ach.unlocked ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                          )}
                        >
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-foreground truncate">{ach.label}</p>
                            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                              {ach.metric}
                            </span>
                          </div>
                          <p className="text-[11px] text-muted-foreground truncate">{ach.desc}</p>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-background/60 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-primary transition-all duration-300"
                          style={{ width: `${ach.progress}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
