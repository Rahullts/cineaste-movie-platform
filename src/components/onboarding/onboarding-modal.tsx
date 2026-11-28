"use client";

import * as React from "react";
import Image from "next/image";
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  Film,
  Globe2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { tmdbFetch } from "@/lib/tmdb-service";
import { getTmdbImageUrl } from "@/lib/image-util";
import { formatYear, cn } from "@/lib/utils";
import type { Movie } from "@/types";

const ONBOARDING_GENRES: { id: number; name: string }[] = [
  { id: 18, name: "Drama" },
  { id: 878, name: "Science Fiction" },
  { id: 53, name: "Thriller" },
  { id: 9648, name: "Mystery" },
  { id: 80, name: "Crime" },
  { id: 28, name: "Action" },
  { id: 35, name: "Comedy" },
  { id: 10749, name: "Romance" },
  { id: 16, name: "Animation" },
  { id: 27, name: "Horror" },
  { id: 99, name: "Documentary" },
  { id: 36, name: "History" },
];

const ONBOARDING_LANGUAGES: { code: string; label: string; region: string }[] = [
  { code: "en", label: "English", region: "Global" },
  { code: "ta", label: "Tamil", region: "Indian Cinema" },
  { code: "ml", label: "Malayalam", region: "Indian Cinema" },
  { code: "te", label: "Telugu", region: "Indian Cinema" },
  { code: "kn", label: "Kannada", region: "Indian Cinema" },
  { code: "hi", label: "Hindi", region: "Indian Cinema" },
  { code: "bn", label: "Bengali", region: "Indian Cinema" },
  { code: "mr", label: "Marathi", region: "Indian Cinema" },
  { code: "ko", label: "Korean", region: "World Cinema" },
  { code: "ja", label: "Japanese", region: "World Cinema" },
  { code: "fr", label: "French", region: "World Cinema" },
  { code: "es", label: "Spanish", region: "World Cinema" },
];

export function getOnboardingStorageKey(userId: string | null | undefined): string {
  return `cineaste:onboarding:v1:${userId || "guest"}`;
}

interface OnboardingModalProps {
  isOpen: boolean;
  onClose: () => void;
  onComplete?: (addedCount: number) => void;
}

export function OnboardingModal({ isOpen, onClose, onComplete }: OnboardingModalProps) {
  const { user, isAuthenticated, updateProfile, updateSettings } = useUser();
  const library = useLibrary();

  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const stepHeadingRef = React.useRef<HTMLHeadingElement>(null);

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [selectedGenres, setSelectedGenres] = React.useState<string[]>(() =>
    user.favorite_genres && user.favorite_genres.length > 0
      ? user.favorite_genres
      : ["Drama", "Science Fiction", "Thriller"]
  );
  const [selectedLanguages, setSelectedLanguages] = React.useState<string[]>(() => {
    const langs = user.favorite_languages || [];
    const mapped = langs
      .map((l) => {
        const hit = ONBOARDING_LANGUAGES.find(
          (o) =>
            o.code.toLowerCase() === l.toLowerCase() ||
            o.label.toLowerCase() === l.toLowerCase()
        );
        return hit?.code;
      })
      .filter(Boolean) as string[];
    return mapped.length > 0 ? mapped : ["en"];
  });

  const [suggestedMovies, setSuggestedMovies] = React.useState<Movie[]>([]);
  const [isLoadingPicks, setIsLoadingPicks] = React.useState(false);
  const [selectedMovies, setSelectedMovies] = React.useState<Map<number, Movie>>(new Map());
  const [isSaving, setIsSaving] = React.useState(false);

  // Sync top-layer native <dialog>
  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (isOpen) {
      setStep(1);
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {}
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Light-dismiss pointer outside fallback
  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleCancel = (e: Event) => {
      e.preventDefault();
      handleSkip();
    };
    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };
    const handlePointerDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const handlePointerUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) handleSkip();
    };
    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("pointerdown", handlePointerDown);
    dialog.addEventListener("pointerup", handlePointerUp);
    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("pointerdown", handlePointerDown);
      dialog.removeEventListener("pointerup", handlePointerUp);
    };
  }, []);

  // Load curated TMDB picks when entering Step 3
  React.useEffect(() => {
    if (!isOpen || step !== 3) return;
    let cancelled = false;

    async function loadPicks() {
      setIsLoadingPicks(true);
      const genreIds = selectedGenres
        .map((name) => ONBOARDING_GENRES.find((g) => g.name === name)?.id)
        .filter(Boolean)
        .slice(0, 3);
      const langParam =
        selectedLanguages.length > 0 ? selectedLanguages.slice(0, 3).join("|") : undefined;

      const res = await tmdbFetch({
        action: "discover",
        with_genres: genreIds.length > 0 ? genreIds.join("|") : undefined,
        language: langParam,
        sort_by: "vote_average.desc",
        min_votes: 150,
        page: 1,
      });

      if (!cancelled) {
        const valid = (res.results || []).filter((m) => Boolean(m.poster_path)).slice(0, 12);
        setSuggestedMovies(valid);
        setIsLoadingPicks(false);
      }
    }

    loadPicks();
    return () => {
      cancelled = true;
    };
  }, [isOpen, step, selectedGenres, selectedLanguages]);

  React.useEffect(() => {
    if (isOpen && stepHeadingRef.current) {
      stepHeadingRef.current.focus();
    }
  }, [step, isOpen]);

  const markOnboardingHandled = () => {
    try {
      const uid = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;
      localStorage.setItem(getOnboardingStorageKey(uid), "done");
      if (uid) localStorage.setItem(getOnboardingStorageKey(null), "done");
    } catch {}
  };

  const handleSkip = () => {
    markOnboardingHandled();
    onClose();
  };

  const toggleGenre = (name: string) => {
    setSelectedGenres((prev) =>
      prev.includes(name) ? prev.filter((g) => g !== name) : [...prev, name].slice(0, 6)
    );
  };

  const toggleLanguage = (code: string) => {
    setSelectedLanguages((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : [...prev, code].slice(0, 5)
    );
  };

  const toggleMoviePick = (m: Movie) => {
    const id = Number(m.tmdb_id || m.id);
    if (!id) return;
    setSelectedMovies((prev) => {
      const next = new Map(prev);
      if (next.has(id)) next.delete(id);
      else next.set(id, m);
      return next;
    });
  };

  const handleFinish = async () => {
    setIsSaving(true);
    try {
      const languageLabels = selectedLanguages
        .map((c) => ONBOARDING_LANGUAGES.find((l) => l.code === c)?.label || c)
        .filter(Boolean);

      await updateProfile({
        favorite_genres: selectedGenres,
        favorite_languages: languageLabels,
      });
      await updateSettings({
        language: selectedLanguages[0] || "en",
      });

      let added = 0;
      for (const m of Array.from(selectedMovies.values())) {
        const res = await library.addToWatchlist({ ...m, status: "want" });
        if (res.ok) added++;
      }

      markOnboardingHandled();
      onComplete?.(added);
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) {
    return <dialog ref={dialogRef} className="hidden" aria-hidden="true" />;
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="onboarding-title"
      className="fixed inset-0 m-auto w-[94vw] max-w-2xl rounded-3xl bg-[#10121C] text-foreground shadow-[0_32px_96px_-16px_rgba(0,0,0,0.9)] p-0 border-0 backdrop:bg-black/75 backdrop:backdrop-blur-sm overflow-hidden"
    >
      <div className="p-6 sm:p-8 space-y-6 max-h-[88vh] overflow-y-auto">
        {/* Top Row: Step Progress & Skip */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#00D878]">
            <Sparkles className="w-4 h-4" />
            <span>Step {step} of 3 • Personalize Cineaste</span>
          </div>

          <button
            type="button"
            onClick={handleSkip}
            aria-label="Skip onboarding"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#9496A1] hover:text-white transition cursor-pointer"
          >
            <span>Skip for now</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Accessible Progress Bar */}
        <nav aria-label="Onboarding progress">
          <ol className="grid grid-cols-3 gap-2">
            {[
              { num: 1, label: "Genres" },
              { num: 2, label: "Languages" },
              { num: 3, label: "First Watchlist" },
            ].map((s) => (
              <li
                key={s.num}
                aria-current={step === s.num ? "step" : undefined}
                className="space-y-1.5"
              >
                <div
                  className={cn(
                    "h-1.5 rounded-full transition-colors",
                    step >= s.num ? "bg-[#00D878]" : "bg-white/[0.08]"
                  )}
                />
                <span
                  className={cn(
                    "block text-[11px] font-medium",
                    step === s.num ? "text-white" : "text-[#9496A1]"
                  )}
                >
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        </nav>

        {/* Step 1: Genres */}
        {step === 1 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1
                id="onboarding-title"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="font-heading text-xl sm:text-2xl font-bold text-white outline-none"
              >
                What genres pull you in?
              </h1>
              <p className="text-xs sm:text-sm text-[#9496A1]">
                Pick a few genres you enjoy. Cineaste uses this to seed your Personal Movie Intelligence.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {ONBOARDING_GENRES.map((g) => {
                const active = selectedGenres.includes(g.name);
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleGenre(g.name)}
                    className={cn(
                      "px-4 py-2 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition cursor-pointer",
                      active
                        ? "bg-[#00D878] text-black shadow-md shadow-[#00D878]/20"
                        : "bg-white/[0.06] text-[#D1D5DB] hover:bg-white/[0.12] hover:text-white"
                    )}
                  >
                    {active && <Check className="w-3.5 h-3.5 stroke-[2.8]" />}
                    <span>{g.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 2: Languages */}
        {step === 2 && (
          <div className="space-y-5">
            <div className="space-y-1">
              <h1
                id="onboarding-title"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="font-heading text-xl sm:text-2xl font-bold text-white outline-none flex items-center gap-2"
              >
                <Globe2 className="w-5 h-5 text-[#00D878]" />
                <span>Which film languages do you watch?</span>
              </h1>
              <p className="text-xs sm:text-sm text-[#9496A1]">
                Choose your favorite regional and world cinema industries—including South Indian &amp; Hindi cinema.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {ONBOARDING_LANGUAGES.map((lang) => {
                const active = selectedLanguages.includes(lang.code);
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleLanguage(lang.code)}
                    className={cn(
                      "px-3.5 py-2.5 rounded-2xl text-left transition flex items-center justify-between gap-2 cursor-pointer",
                      active
                        ? "bg-[#00D878]/20 text-white ring-1 ring-[#00D878]"
                        : "bg-white/[0.05] text-[#D1D5DB] hover:bg-white/[0.09]"
                    )}
                  >
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold truncate">{lang.label}</p>
                      <p className="text-[10px] text-[#9496A1] truncate">{lang.region}</p>
                    </div>
                    {active && <Check className="w-4 h-4 text-[#00D878] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 3: First Watchlist Picks */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="space-y-1">
              <h1
                id="onboarding-title"
                ref={stepHeadingRef}
                tabIndex={-1}
                className="font-heading text-xl sm:text-2xl font-bold text-white outline-none"
              >
                Pick 1–3 films for your Watchlist
              </h1>
              <p className="text-xs sm:text-sm text-[#9496A1]">
                Live matches based on your selected tastes. Tap any poster to queue it.
              </p>
            </div>

            {isLoadingPicks ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#9496A1]">
                <Loader2 className="w-4 h-4 animate-spin text-[#00D878]" />
                <span>Finding films matching your preferences...</span>
              </div>
            ) : suggestedMovies.length === 0 ? (
              <div className="py-10 text-center text-sm text-[#9496A1] rounded-2xl bg-white/[0.03]">
                No instant preview matched those exact filters—you can finish and explore the full Discover catalog!
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {suggestedMovies.slice(0, 8).map((m) => {
                  const mid = Number(m.tmdb_id || m.id);
                  const picked = selectedMovies.has(mid);
                  const posterUrl = m.poster_path ? getTmdbImageUrl(m.poster_path, "w342") : null;
                  return (
                    <button
                      key={mid}
                      type="button"
                      aria-pressed={picked}
                      onClick={() => toggleMoviePick(m)}
                      className="group text-left space-y-1.5 cursor-pointer"
                    >
                      <div
                        className={cn(
                          "relative aspect-[2/3] w-full rounded-xl overflow-hidden bg-[#171A26] transition",
                          picked ? "ring-2 ring-[#00D878]" : "opacity-90 group-hover:opacity-100"
                        )}
                      >
                        {posterUrl ? (
                          <Image
                            src={posterUrl}
                            alt={m.title}
                            fill
                            sizes="150px"
                            className="object-cover"
                          />
                        ) : (
                          <div className="w-full h-full grid place-items-center text-[#9496A1]">
                            <Film className="w-6 h-6" />
                          </div>
                        )}
                        <div
                          className={cn(
                            "absolute top-2 right-2 w-7 h-7 rounded-full grid place-items-center transition",
                            picked ? "bg-[#00D878] text-black" : "bg-black/75 text-white"
                          )}
                        >
                          {picked ? (
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                          ) : (
                            <Bookmark className="w-3.5 h-3.5" />
                          )}
                        </div>
                      </div>
                      <p className="text-xs font-semibold text-white truncate">{m.title}</p>
                      <p className="text-[10px] text-[#9496A1]">{formatYear(m.release_date)}</p>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Footer Controls */}
        <div className="pt-2 flex items-center justify-between gap-3">
          <div>
            {step > 1 && (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-xs font-semibold text-white transition cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Back</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {step < 3 ? (
              <button
                type="button"
                onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#00D878] hover:bg-[#00B855] text-black text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isSaving}
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-[#00D878] hover:bg-[#00B855] disabled:opacity-60 text-black text-xs sm:text-sm font-bold transition cursor-pointer"
              >
                {isSaving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Saving Vault...</span>
                  </>
                ) : (
                  <>
                    <span>
                      {selectedMovies.size > 0
                        ? `Save Preferences & Add ${selectedMovies.size} Film${selectedMovies.size > 1 ? "s" : ""}`
                        : "Save Preferences & Enter"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </dialog>
  );
}
