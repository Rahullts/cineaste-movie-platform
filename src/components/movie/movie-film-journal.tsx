"use client";

import * as React from "react";
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  PenLine,
  RotateCcw,
  Star,
  ThumbsDown,
  ThumbsUp,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import type { MovieStatus } from "@/types";

const STATUS_OPTIONS: { value: MovieStatus; label: string }[] = [
  { value: "want", label: "Watchlist" },
  { value: "watching", label: "Watching" },
  { value: "watched", label: "Watched" },
  { value: "dropped", label: "Dropped" },
];

interface MovieFilmJournalProps {
  currentStatus: MovieStatus;
  onStatusChange: (status: MovieStatus) => void;
  personalRating: number;
  onRatingCommit: (score: number) => void;
  onClearRating: () => void;
  watchedDate: string;
  onWatchedDateChange: (dateStr: string) => void;
  remindOn: string;
  onReminderChange: (remindOn: string | null) => void;
  personalReview: string;
  onReviewChange: (value: string) => void;
  onSaveReview: (overrideWatchedDate?: string) => void;
  onClearReview: () => void;
  isSavingReview: boolean;
  reviewSaveState: "idle" | "saving" | "saved" | "error";
  reviewError: string | null;
  journalSyncError: string | null;
  savedTimestamp?: string | null;
}

function getTodayIsoLocal(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getDefaultTomorrowIso(): string {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function formatJournalTimestamp(raw?: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

/**
 * Compact Personal Rating & Notes Strip
 * Replaces the heavy duplicate "Your Film Journal" box so Watchlist/Watched live
 * unambiguously in the hero while rating, reviews, dates, reminders, and advanced
 * statuses (Watching / Dropped) remain cleanly one click away.
 */
export function MovieFilmJournal({
  currentStatus,
  onStatusChange,
  personalRating,
  onRatingCommit,
  onClearRating,
  watchedDate,
  onWatchedDateChange,
  remindOn,
  onReminderChange,
  personalReview,
  onReviewChange,
  onSaveReview,
  onClearReview,
  isSavingReview,
  reviewSaveState,
  reviewError,
  journalSyncError,
  savedTimestamp,
}: MovieFilmJournalProps) {
  const { user } = useUser();
  const ratingSystem = user?.settings?.rating_system || "stars5";

  const [isDrawerOpen, setIsDrawerOpen] = React.useState(false);
  const [hoverScore, setHoverScore] = React.useState<number | null>(null);
  const [draftDate, setDraftDate] = React.useState<string>(watchedDate);
  const [draftRemindOn, setDraftRemindOn] = React.useState<string>(remindOn);
  const [screeningDateError, setScreeningDateError] = React.useState<string | null>(null);
  const [reminderDateError, setReminderDateError] = React.useState<string | null>(null);

  React.useEffect(() => {
    setDraftDate(watchedDate);
  }, [watchedDate]);

  React.useEffect(() => {
    setDraftRemindOn(remindOn);
  }, [remindOn]);

  const activeScore = hoverScore !== null ? hoverScore : personalRating;
  const hasSavedReview = personalReview.trim().length > 0;
  const hasReminder = Boolean(remindOn);
  const formattedSavedAt = formatJournalTimestamp(savedTimestamp);
  const showNonHeroStatus = currentStatus === "watching" || currentStatus === "dropped";

  const handleSave = () => {
    if (draftDate && draftDate > getTodayIsoLocal()) {
      setScreeningDateError("Screening date cannot be in the future.");
      return;
    }
    setScreeningDateError(null);
    onSaveReview(draftDate || undefined);
  };

  const handleReminderSave = () => {
    if (!draftRemindOn) {
      setReminderDateError(null);
      onReminderChange(null);
      return;
    }
    if (draftRemindOn < getTodayIsoLocal()) {
      setReminderDateError("Pick today or a future date.");
      return;
    }
    setReminderDateError(null);
    onReminderChange(draftRemindOn);
  };

  return (
    <section aria-label="Rate and review" className="space-y-3">
      {(journalSyncError || reviewError) && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 px-4 py-2.5 flex items-center gap-2 text-xs text-rose-400"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{journalSyncError || reviewError}</span>
        </div>
      )}

      {/* Sleek Single-Row Rating & Quick Note Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-card/85 glass-rim px-4 sm:px-5 py-3">
        {/* Left: Instant Inline Rater matching User Rating Preference */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span className="text-xs font-medium text-muted-foreground whitespace-nowrap">
            {personalRating > 0 ? "Your rating" : "Rate this film"}
          </span>

          {ratingSystem === "thumbs" ? (
            <div className="inline-flex items-center gap-1.5">
              <button
                type="button"
                aria-label="Recommend film"
                aria-pressed={personalRating >= 6}
                onClick={() => onRatingCommit(8)}
                className={cn(
                  "h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer",
                  personalRating >= 6
                    ? "bg-primary text-primary-foreground font-semibold"
                    : "bg-secondary/80 text-muted-foreground hover:text-foreground"
                )}
              >
                <ThumbsUp className="w-3.5 h-3.5" />
                <span>Liked</span>
              </button>
              <button
                type="button"
                aria-label="Do not recommend film"
                aria-pressed={personalRating > 0 && personalRating < 6}
                onClick={() => onRatingCommit(3)}
                className={cn(
                  "h-8 px-3 rounded-full inline-flex items-center gap-1.5 text-xs font-medium transition cursor-pointer",
                  personalRating > 0 && personalRating < 6
                    ? "bg-rose-500 text-white font-semibold"
                    : "bg-secondary/80 text-muted-foreground hover:text-foreground"
                )}
              >
                <ThumbsDown className="w-3.5 h-3.5" />
                <span>Pass</span>
              </button>
            </div>
          ) : ratingSystem === "ten" ? (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((val) => {
                const selected = Math.round(personalRating) === val;
                return (
                  <button
                    key={val}
                    type="button"
                    aria-label={`Rate ${val} out of 10`}
                    aria-pressed={selected}
                    onClick={() => onRatingCommit(val)}
                    className={cn(
                      "w-7 h-7 rounded-full text-xs font-semibold tabular-nums transition cursor-pointer shrink-0",
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-secondary/70 text-muted-foreground hover:text-foreground hover:bg-secondary"
                    )}
                  >
                    {val}
                  </button>
                );
              })}
            </div>
          ) : (
            <div
              className="inline-flex items-center gap-0.5"
              onMouseLeave={() => setHoverScore(null)}
              role="group"
              aria-label="Star rating"
            >
              {[1, 2, 3, 4, 5].map((starIdx) => {
                const scoreVal = starIdx * 2;
                const filled = activeScore >= scoreVal;
                return (
                  <button
                    key={starIdx}
                    type="button"
                    aria-label={`Rate ${starIdx} out of 5 stars`}
                    aria-pressed={personalRating === scoreVal}
                    onMouseEnter={() => setHoverScore(scoreVal)}
                    onClick={() => onRatingCommit(scoreVal)}
                    className="w-8 h-8 rounded-full grid place-items-center transition-transform hover:scale-110 cursor-pointer"
                  >
                    <Star
                      className={cn(
                        "w-5 h-5 transition-colors",
                        filled
                          ? "text-[#FFD60A] fill-[#FFD60A]"
                          : "text-muted-foreground/50 hover:text-foreground/75"
                      )}
                    />
                  </button>
                );
              })}
              {personalRating > 0 && (
                <span className="ml-1.5 text-xs font-semibold text-foreground tabular-nums">
                  {(personalRating / 2).toFixed(1)} / 5
                </span>
              )}
            </div>
          )}

          {personalRating > 0 && (
            <button
              type="button"
              onClick={onClearRating}
              title="Clear rating"
              aria-label="Clear rating"
              className="text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}
        </div>

        {/* Right: Quiet Secondary Triggers */}
        <div className="flex items-center gap-2 shrink-0">
          {showNonHeroStatus && (
            <span className="px-2.5 py-1 rounded-full bg-primary/15 text-primary text-[11px] font-semibold capitalize">
              {currentStatus}
            </span>
          )}

          {hasReminder && (
            <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary text-xs text-muted-foreground tabular-nums">
              <Bell className="w-3 h-3 text-primary" />
              {remindOn}
            </span>
          )}

          <button
            type="button"
            aria-expanded={isDrawerOpen}
            onClick={() => setIsDrawerOpen((prev) => !prev)}
            data-testid="toggle-review-drawer-btn"
            className={cn(
              "h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 transition cursor-pointer",
              isDrawerOpen || hasSavedReview
                ? "bg-secondary text-foreground hover:bg-accent"
                : "bg-secondary/75 text-muted-foreground hover:text-foreground hover:bg-secondary"
            )}
          >
            <PenLine className="w-3.5 h-3.5" />
            <span>{hasSavedReview ? "Edit note" : "Add note"}</span>
            {isDrawerOpen ? (
              <ChevronUp className="w-3.5 h-3.5 opacity-70" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            )}
          </button>
        </div>
      </div>

      {/* Subtle Quoted Note Preview when collapsed */}
      {!isDrawerOpen && hasSavedReview && (
        <div className="rounded-2xl bg-card/55 px-4 sm:px-5 py-3 flex items-start justify-between gap-4">
          <p className="text-xs sm:text-sm text-foreground/85 leading-relaxed line-clamp-2 italic">
            &ldquo;{personalReview.trim()}&rdquo;
          </p>
          {formattedSavedAt && (
            <span className="text-[11px] text-muted-foreground whitespace-nowrap shrink-0 pt-0.5">
              {formattedSavedAt}
            </span>
          )}
        </div>
      )}

      {/* Expandable Borderless Note, Screening Date, Reminder & Status Drawer */}
      {isDrawerOpen && (
        <div className="rounded-2xl bg-card/85 glass-rim p-4 sm:p-6 space-y-5 animate-fadeIn">
          <div className="space-y-2">
            <label
              htmlFor="personal-movie-review"
              className="text-xs font-medium text-muted-foreground block"
            >
              Personal review or takeaway
            </label>
            <textarea
              id="personal-movie-review"
              rows={3}
              value={personalReview}
              onChange={(e) => onReviewChange(e.target.value)}
              placeholder="Write a short note on what stayed with you..."
              className="w-full rounded-xl bg-elevated px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground outline-none border-0 focus:ring-2 focus:ring-primary/40 resize-y"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                {reviewSaveState === "saved" && (
                  <span className="inline-flex items-center gap-1 text-primary font-medium">
                    <Check className="w-3.5 h-3.5" />
                    Saved
                  </span>
                )}
                {formattedSavedAt && reviewSaveState !== "saved" && (
                  <span>Updated {formattedSavedAt}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {hasSavedReview && (
                  <button
                    type="button"
                    onClick={onClearReview}
                    className="h-8 px-3 rounded-full bg-secondary hover:bg-accent text-xs text-muted-foreground hover:text-foreground transition cursor-pointer"
                  >
                    Clear
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSavingReview}
                  onClick={handleSave}
                  className="h-8 px-4 rounded-full bg-primary hover:brightness-110 text-primary-foreground text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                >
                  {isSavingReview ? "Saving..." : "Save note"}
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-3 border-t border-white/[0.06]">
            {/* Screening Date */}
            <div className="space-y-1.5">
              <label
                htmlFor="screening-date-input"
                className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>Date watched</span>
              </label>
              <input
                id="screening-date-input"
                type="date"
                max={getTodayIsoLocal()}
                value={draftDate}
                onChange={(e) => {
                  const next = e.target.value;
                  setDraftDate(next);
                  if (next && next > getTodayIsoLocal()) {
                    setScreeningDateError("Cannot be in the future.");
                  } else {
                    setScreeningDateError(null);
                    onWatchedDateChange(next);
                  }
                }}
                className="w-full h-9 rounded-xl bg-elevated px-3 text-xs text-foreground outline-none border-0 focus:ring-2 focus:ring-primary/40"
              />
              {screeningDateError && (
                <p className="text-[11px] text-rose-400">{screeningDateError}</p>
              )}
            </div>

            {/* Watch Reminder */}
            <div className="space-y-1.5">
              <label
                htmlFor="reminder-date-input"
                className="text-xs font-medium text-muted-foreground inline-flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5 text-primary" />
                <span>Remind me to watch</span>
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="reminder-date-input"
                  type="date"
                  min={getTodayIsoLocal()}
                  value={draftRemindOn}
                  onChange={(e) => setDraftRemindOn(e.target.value)}
                  className="flex-1 min-w-0 h-9 rounded-xl bg-elevated px-3 text-xs text-foreground outline-none border-0 focus:ring-2 focus:ring-primary/40"
                />
                <button
                  type="button"
                  onClick={handleReminderSave}
                  className="h-9 px-3 rounded-xl bg-secondary hover:bg-accent text-xs font-medium text-foreground cursor-pointer shrink-0"
                >
                  {draftRemindOn ? "Set" : "Clear"}
                </button>
              </div>
              {reminderDateError ? (
                <p className="text-[11px] text-rose-400">{reminderDateError}</p>
              ) : (
                !draftRemindOn && (
                  <button
                    type="button"
                    onClick={() => {
                      const tmr = getDefaultTomorrowIso();
                      setDraftRemindOn(tmr);
                      onReminderChange(tmr);
                    }}
                    className="text-[11px] text-primary hover:underline cursor-pointer"
                  >
                    Quick set for tomorrow
                  </button>
                )
              )}
            </div>

            {/* Advanced Status Selector (Watching / Dropped tucked cleanly here) */}
            <div className="space-y-1.5">
              <span className="text-xs font-medium text-muted-foreground block">
                Library status
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {STATUS_OPTIONS.map((opt) => {
                  const active = currentStatus === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onStatusChange(opt.value)}
                      className={cn(
                        "h-9 px-2.5 rounded-xl text-xs font-medium transition cursor-pointer",
                        active
                          ? "bg-primary text-primary-foreground font-semibold"
                          : "bg-elevated text-muted-foreground hover:text-foreground"
                      )}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
