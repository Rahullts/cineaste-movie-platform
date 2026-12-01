"use client";

import * as React from "react";
import {
  AlertCircle,
  Bell,
  Calendar,
  Check,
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
  const [dragValue, setDragValue] = React.useState<number | null>(null);
  const [draftDate, setDraftDate] = React.useState<string>(watchedDate);
  const [draftRemindOn, setDraftRemindOn] = React.useState<string>(remindOn);
  const [screeningDateError, setScreeningDateError] = React.useState<string | null>(null);
  const [reminderDateError, setReminderDateError] = React.useState<string | null>(null);
  const [blockedSaveMsg, setBlockedSaveMsg] = React.useState<string | null>(null);
  const screeningInputRef = React.useRef<HTMLInputElement | null>(null);
  const reminderInputRef = React.useRef<HTMLInputElement | null>(null);
  const sliderCommitTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastCommittedRef = React.useRef<number>(personalRating);
  const sliderValue = dragValue ?? personalRating;
  const todayIso = getTodayIsoLocal();
  const formattedUpdated = formatJournalTimestamp(savedTimestamp);

  React.useEffect(() => {
    setDraftDate(watchedDate);
    setScreeningDateError(null);
    setBlockedSaveMsg(null);
  }, [watchedDate]);

  React.useEffect(() => {
    setDraftRemindOn(remindOn);
    setReminderDateError(null);
  }, [remindOn]);

  React.useEffect(() => {
    lastCommittedRef.current = personalRating;
    setDragValue(null);
  }, [personalRating]);

  const flushSliderCommit = React.useCallback(
    (val: number) => {
      if (sliderCommitTimerRef.current) {
        clearTimeout(sliderCommitTimerRef.current);
        sliderCommitTimerRef.current = null;
      }
      setDragValue(null);
      if (val !== lastCommittedRef.current) {
        lastCommittedRef.current = val;
        if (val <= 0) {
          onClearRating();
        } else {
          onRatingCommit(val);
        }
      }
    },
    [onRatingCommit, onClearRating]
  );

  React.useEffect(() => {
    return () => {
      if (sliderCommitTimerRef.current) {
        clearTimeout(sliderCommitTimerRef.current);
      }
    };
  }, []);

  const handleSliderInput = (nextVal: number) => {
    setDragValue(nextVal);
    if (sliderCommitTimerRef.current) {
      clearTimeout(sliderCommitTimerRef.current);
    }
    sliderCommitTimerRef.current = setTimeout(() => {
      flushSliderCommit(nextVal);
    }, 140);
  };

  const progressPct = Math.max(0, Math.min(100, (sliderValue / 10) * 100));
  const wordCount = personalReview.trim()
    ? personalReview.trim().split(/\s+/).length
    : 0;
  const hasReminder = Boolean(remindOn);

  return (
    <section aria-label="Your Film Journal" className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
        <div className="space-y-0.5">
          <p className="text-[11px] font-medium uppercase tracking-[0.16em] text-primary">
            Personal Memory
          </p>
          <h2 className="font-heading text-xl sm:text-2xl font-semibold tracking-tight text-foreground">
            Your Film Journal
          </h2>
        </div>
        <p className="text-xs text-muted-foreground">
          Private status, rating, screening log, and lasting impressions.
        </p>
      </div>

      {journalSyncError && (
        <div
          role="alert"
          className="rounded-xl bg-rose-500/10 border border-rose-500/30 px-4 py-2.5 flex items-center gap-2 text-xs text-rose-300"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{journalSyncError}</span>
        </div>
      )}

      <div className="rounded-[28px] bg-card cinema-surface-soft border-0 p-5 sm:p-7 grid grid-cols-1 lg:grid-cols-12 gap-7">
        {/* Left Column: Watch Status, 0.5-Step Rating Slider, Screening Date & Reminder */}
        <div className="lg:col-span-5 space-y-6">
          {/* 4-Segment Watch Status */}
          <div className="space-y-2">
            <label className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground block">
              Watch Status
            </label>
            <div
              role="group"
              aria-label="Watch Status"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-elevated border-0"
            >
              {STATUS_OPTIONS.map((opt) => {
                const active = currentStatus === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onStatusChange(opt.value)}
                    className={cn(
                      "min-h-[44px] sm:min-h-[38px] px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer text-center",
                      active
                        ? "bg-primary text-primary-foreground font-semibold shadow-sm"
                        : "text-muted-foreground hover:text-foreground hover:bg-card"
                    )}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Personal Rating Control — adapts cleanly to user preferred Rating System */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="journal-rating-slider"
                className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground"
              >
                Your Score{" "}
                <span className="lowercase text-[10px] font-normal opacity-75">
                  ({ratingSystem === "ten" ? "10-pt" : ratingSystem === "thumbs" ? "recommend" : "5-star"})
                </span>
              </label>
              <div className="flex items-center gap-2.5">
                <span className="font-heading text-lg font-semibold text-foreground tabular-nums">
                  {sliderValue > 0 ? (
                    ratingSystem === "stars5" ? (
                      <>
                        <span className="text-primary">{(sliderValue / 2).toFixed(1)} ★</span>
                        <span className="text-xs text-muted-foreground font-normal">
                          {" "}
                          / 5 ({sliderValue.toFixed(1)}/10)
                        </span>
                      </>
                    ) : ratingSystem === "thumbs" ? (
                      <>
                        <span className="text-primary">
                          {sliderValue >= 6 ? "Recommended" : "Not Recommended"}
                        </span>
                        <span className="text-xs text-muted-foreground font-normal">
                          {" "}
                          ({sliderValue.toFixed(0)}/10)
                        </span>
                      </>
                    ) : (
                      <>
                        <span className="text-primary">{sliderValue.toFixed(1)}</span>
                        <span className="text-xs text-muted-foreground font-normal"> / 10</span>
                      </>
                    )
                  ) : (
                    <span className="text-xs text-muted-foreground font-normal">Unrated</span>
                  )}
                </span>
                {sliderValue > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setDragValue(null);
                      lastCommittedRef.current = 0;
                      onClearRating();
                    }}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 -my-2 sm:my-0 px-2 sm:px-1 text-[11px] text-muted-foreground hover:text-foreground inline-flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                )}
              </div>
            </div>

            {ratingSystem === "thumbs" && (
              <div className="flex items-center gap-2.5 pb-1">
                <button
                  type="button"
                  aria-pressed={sliderValue >= 6}
                  onClick={() => {
                    setDragValue(9);
                    flushSliderCommit(9);
                  }}
                  className={cn(
                    "flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer",
                    sliderValue >= 6
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "bg-elevated text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ThumbsUp className="w-4 h-4" />
                  <span>Recommend</span>
                </button>
                <button
                  type="button"
                  aria-pressed={sliderValue > 0 && sliderValue < 6}
                  onClick={() => {
                    setDragValue(3);
                    flushSliderCommit(3);
                  }}
                  className={cn(
                    "flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition cursor-pointer",
                    sliderValue > 0 && sliderValue < 6
                      ? "bg-rose-500 text-white shadow-sm"
                      : "bg-elevated text-muted-foreground hover:text-foreground"
                  )}
                >
                  <ThumbsDown className="w-4 h-4" />
                  <span>Pass</span>
                </button>
              </div>
            )}

            <input
              id="journal-rating-slider"
              data-testid="journal-rating-slider"
              type="range"
              min={0}
              max={10}
              step={0.5}
              value={sliderValue}
              aria-label="Personal rating out of 10"
              aria-valuetext={sliderValue > 0 ? `${sliderValue} out of 10` : "Unrated"}
              style={{ "--slider-progress": `${progressPct}%` } as React.CSSProperties}
              onChange={(e) => handleSliderInput(Number(e.target.value))}
              onPointerUp={(e) =>
                flushSliderCommit(Number((e.target as HTMLInputElement).value))
              }
              onKeyUp={(e) =>
                flushSliderCommit(Number((e.target as HTMLInputElement).value))
              }
              onBlur={(e) =>
                flushSliderCommit(Number((e.target as HTMLInputElement).value))
              }
              className="cineaste-range w-full"
            />

            {/* Quick 5-Star Visual Indicator */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground">
              <div className="flex items-center gap-0.5 sm:gap-1" aria-label="Quick 5-star shortcuts">
                {[2, 4, 6, 8, 10].map((val, idx) => {
                  const filled = sliderValue >= val;
                  const halfFilled = !filled && sliderValue >= val - 1;
                  return (
                    <button
                      key={val}
                      type="button"
                      onClick={() => {
                        setDragValue(val);
                        flushSliderCommit(val);
                      }}
                      aria-label={`Rate ${val} out of 10 (${idx + 1} stars)`}
                      title={`Rate ${val} / 10 (${idx + 1} stars)`}
                      className="min-w-[40px] min-h-[40px] sm:min-w-[28px] sm:min-h-[28px] grid place-items-center rounded-md hover:bg-elevated cursor-pointer transition-colors"
                    >
                      <Star
                        className={cn(
                          "w-4 h-4",
                          filled
                            ? "text-primary fill-primary"
                            : halfFilled
                              ? "text-primary/70 fill-primary/40"
                              : "text-muted-foreground/40"
                        )}
                      />
                    </button>
                  );
                })}
              </div>
              <span className="tabular-nums">0.5 step precision</span>
            </div>
          </div>

          {/* Screening Date + Persistent Reminder (with buffered validation & recovery) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
            <div className="space-y-1.5">
              <label
                htmlFor="journal-screening-date"
                className="text-xs font-medium text-muted-foreground flex items-center gap-1.5"
              >
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>Screening Date</span>
              </label>
              <input
                ref={screeningInputRef}
                id="journal-screening-date"
                data-testid="journal-screening-date"
                type="date"
                max={todayIso}
                value={draftDate}
                aria-invalid={screeningDateError ? "true" : "false"}
                aria-describedby={screeningDateError ? "screening-date-error" : undefined}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraftDate(val);
                  setBlockedSaveMsg(null);
                  if (val && val > todayIso) {
                    setScreeningDateError(`Choose today (${todayIso}) or an earlier screening date.`);
                    return;
                  }
                  setScreeningDateError(null);
                  onWatchedDateChange(val);
                }}
                onBlur={(e) => {
                  const val = e.target.value;
                  if (val && val > todayIso) {
                    setScreeningDateError(`Choose today (${todayIso}) or an earlier screening date.`);
                  } else {
                    setScreeningDateError(null);
                  }
                }}
                className={cn(
                  "cineaste-field w-full min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-xl bg-elevated border-0 text-xs text-foreground outline-none tabular-nums transition-all",
                  screeningDateError
                    ? "ring-2 ring-rose-400"
                    : "focus:ring-2 focus:ring-primary/35"
                )}
              />
              {screeningDateError && (
                <p
                  id="screening-date-error"
                  role="alert"
                  className="text-[11px] text-rose-500 flex items-start gap-1 leading-snug"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{screeningDateError}</span>
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="journal-reminder-date"
                className="text-xs font-medium text-muted-foreground flex items-center gap-1.5"
              >
                <Bell className="w-3.5 h-3.5 text-primary" />
                <span>Remind to Watch</span>
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  data-testid="journal-reminder-toggle"
                  aria-pressed={hasReminder}
                  onClick={() => {
                    setReminderDateError(null);
                    setBlockedSaveMsg(null);
                    if (hasReminder) {
                      setDraftRemindOn("");
                      onReminderChange(null);
                    } else {
                      const nextDef = getDefaultTomorrowIso();
                      setDraftRemindOn(nextDef);
                      onReminderChange(nextDef);
                    }
                  }}
                  className={cn(
                    "min-h-[44px] sm:min-h-0 sm:h-9 px-3 rounded-full border-0 text-xs font-medium inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0",
                    hasReminder
                      ? "bg-primary/15 text-primary font-semibold"
                      : "bg-elevated text-muted-foreground hover:text-foreground"
                  )}
                >
                  {hasReminder ? <Check className="w-3.5 h-3.5" /> : <Bell className="w-3.5 h-3.5" />}
                  <span>{hasReminder ? "Set" : "Remind"}</span>
                </button>
                {hasReminder && (
                  <input
                    ref={reminderInputRef}
                    id="journal-reminder-date"
                    data-testid="journal-reminder-date"
                    type="date"
                    min={todayIso}
                    value={draftRemindOn}
                    aria-invalid={reminderDateError ? "true" : "false"}
                    aria-describedby={reminderDateError ? "reminder-date-error" : undefined}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftRemindOn(val);
                      setBlockedSaveMsg(null);
                      if (val && val < todayIso) {
                        setReminderDateError(`Choose today (${todayIso}) or an upcoming date.`);
                        return;
                      }
                      setReminderDateError(null);
                      onReminderChange(val || null);
                    }}
                    className={cn(
                      "cineaste-field flex-1 min-w-0 min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-elevated border-0 text-xs text-foreground outline-none tabular-nums transition-all",
                      reminderDateError
                        ? "ring-2 ring-rose-400"
                        : "focus:ring-2 focus:ring-primary/35"
                    )}
                  />
                )}
              </div>
              {reminderDateError && (
                <p
                  id="reminder-date-error"
                  role="alert"
                  className="text-[11px] text-rose-400 flex items-start gap-1 leading-snug"
                >
                  <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                  <span>{reminderDateError}</span>
                </p>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Private Impressions */}
        <div className="lg:col-span-7 flex flex-col justify-between gap-3 lg:pl-7 lg:border-l lg:border-border">
          <div className="space-y-2.5 flex-1 flex flex-col">
            <div className="flex items-center justify-between gap-2">
              <div>
                <label
                  htmlFor="journal-impressions"
                  className="text-xs font-medium uppercase tracking-[0.14em] text-muted-foreground block"
                >
                  Private Impressions
                </label>
                <p className="font-editorial italic text-sm text-foreground/90 mt-0.5">
                  What stayed with you after the credits?
                </p>
              </div>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {wordCount} {wordCount === 1 ? "word" : "words"}
              </span>
            </div>

            <textarea
              id="journal-impressions"
              data-testid="journal-impressions-input"
              rows={5}
              value={personalReview}
              onChange={(e) => onReviewChange(e.target.value)}
              placeholder="Write private screening thoughts, cinematography notes, emotional resonance, or scenes worth revisiting..."
              className="w-full flex-1 min-h-[140px] rounded-2xl bg-elevated border-0 focus:ring-2 focus:ring-primary/35 p-4 font-editorial text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground/75 outline-none resize-y transition-all"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="min-h-[20px] text-xs" role="status" aria-live="polite">
              {blockedSaveMsg ? (
                <span className="text-rose-500 inline-flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{blockedSaveMsg}</span>
                </span>
              ) : reviewSaveState === "error" && reviewError ? (
                <span className="text-rose-500 inline-flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>{reviewError}</span>
                  <button
                    type="button"
                    onClick={() => onSaveReview(draftDate)}
                    className="underline font-medium hover:text-rose-400 cursor-pointer"
                  >
                    Retry
                  </button>
                </span>
              ) : reviewSaveState === "saving" ? (
                <span className="text-muted-foreground">Saving to your archive...</span>
              ) : reviewSaveState === "saved" ? (
                <span className="text-primary inline-flex items-center gap-1">
                  <Check className="w-3.5 h-3.5" />
                  <span>
                    Saved to archive{formattedUpdated ? ` · ${formattedUpdated}` : ""}
                  </span>
                </span>
              ) : formattedUpdated ? (
                <span className="text-muted-foreground">
                  Last saved {formattedUpdated} · Stored privately in your vault.
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Stored privately in your film vault.
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {personalReview.trim().length > 0 && (
                <button
                  type="button"
                  onClick={onClearReview}
                  disabled={isSavingReview}
                  className="min-h-[44px] sm:min-h-0 sm:h-9 px-3.5 rounded-full border-0 bg-elevated text-xs text-muted-foreground hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                data-testid="journal-save-btn"
                onClick={() => {
                  const latestScreening = screeningInputRef.current?.value ?? draftDate;
                  if (screeningDateError || (latestScreening && latestScreening > todayIso)) {
                    const msg = `Choose today (${todayIso}) or an earlier screening date.`;
                    setScreeningDateError(msg);
                    setBlockedSaveMsg("Fix the invalid screening date before saving.");
                    screeningInputRef.current?.focus();
                    return;
                  }
                  const latestReminder = reminderInputRef.current?.value ?? draftRemindOn;
                  if (reminderDateError || (latestReminder && latestReminder < todayIso)) {
                    const msg = `Choose today (${todayIso}) or an upcoming date.`;
                    setReminderDateError(msg);
                    setBlockedSaveMsg("Fix the invalid reminder date before saving.");
                    reminderInputRef.current?.focus();
                    return;
                  }
                  setBlockedSaveMsg(null);
                  onSaveReview(latestScreening);
                }}
                disabled={isSavingReview}
                className="min-h-[44px] sm:min-h-0 sm:h-9 px-5 rounded-full bg-primary text-primary-foreground text-xs font-semibold hover:brightness-110 transition disabled:opacity-50 cursor-pointer shadow-sm"
              >
                {isSavingReview ? "Saving..." : "Save Impressions"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
