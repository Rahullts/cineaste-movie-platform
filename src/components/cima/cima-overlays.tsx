"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUpRight, LogIn, LogOut, Share2, Sliders, X } from "lucide-react";

export const CIMA_VOICE_PROMPTS = [
  "Unpredictable endings",
  "Nonlinear storytelling",
  "Emotional real-life stories",
  "Tamil crime thrillers",
] as const;

export const CIMA_FILTER_LANGUAGES = [
  { code: "all", label: "All" },
  { code: "ta", label: "Tamil" },
  { code: "ml", label: "Malayalam" },
  { code: "te", label: "Telugu" },
  { code: "hi", label: "Hindi" },
  { code: "en", label: "English" },
  { code: "ko", label: "Korean" },
  { code: "ja", label: "Japanese" },
  { code: "fr", label: "European" },
] as const;

export const CIMA_FILTER_MOODS = [
  { id: "all", label: "All" },
  { id: "Thriller", label: "Thriller" },
  { id: "Crime", label: "Crime" },
  { id: "Drama", label: "Drama" },
  { id: "Emotional", label: "Emotional" },
  { id: "Sci-Fi", label: "Sci-Fi" },
  { id: "Mystery", label: "Mystery" },
  { id: "Action", label: "Action" },
  { id: "Horror", label: "Horror" },
  { id: "Romance", label: "Romance" },
  { id: "Comedy", label: "Comedy" },
] as const;

export interface CimaFilters {
  type: "all" | "movie" | "tv";
  language: string;
  mood: string;
  era: "all" | "2020s" | "2010s" | "classic";
  minRating: number;
}

export const DEFAULT_CIMA_FILTERS: CimaFilters = {
  type: "all",
  language: "all",
  mood: "all",
  era: "all",
  minRating: 0,
};

export function VoiceDiscoveryOverlay({
  isOpen,
  isListening,
  statusText,
  onClose,
  onPickPrompt,
}: {
  isOpen: boolean;
  isListening: boolean;
  statusText?: string | null;
  onClose: () => void;
  onPickPrompt: (prompt: string) => void;
}) {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Voice Discovery"
      className="fixed inset-0 z-50 bg-[#08080A]/94 backdrop-blur-xl flex flex-col justify-between p-6 md:p-10"
    >
      <div className="w-full max-w-[640px] mx-auto pt-2 flex items-center justify-between">
        <span className="text-[12px] font-medium tracking-wider uppercase text-[#E0A958]">
          Voice Discovery
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close voice search"
          className="w-10 h-10 rounded-full bg-[#1B1B21] hover:bg-[#24242C] flex items-center justify-center text-[#F5F5F7] cursor-pointer transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex flex-col items-center text-center space-y-5">
        <div className="h-14 flex items-center justify-center gap-2">
          {[0.45, 0.85, 1, 0.75, 0.45].map((h, i) => (
            <span
              key={i}
              className="w-[3px] rounded-full bg-[#E0A958] cima-minimal-bar"
              style={{
                height: `${Math.round(h * 44)}px`,
                animationDelay: `${i * 0.14}s`,
                animationPlayState: isListening ? "running" : "paused",
              }}
            />
          ))}
        </div>
        <div>
          <h2 className="cima-display text-[26px] md:text-[32px] font-semibold text-[#F5F5F7]">
            {isListening ? "Listening…" : "Speak or pick a mood"}
          </h2>
          <p className="text-[13.5px] text-[#A1A1AA] mt-1 max-w-md">
            {statusText || "Describe a story, mood, or ending"}
          </p>
        </div>
      </div>

      <div className="w-full max-w-[520px] mx-auto space-y-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {CIMA_VOICE_PROMPTS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => onPickPrompt(prompt)}
            className="w-full text-left px-4 py-3.5 rounded-2xl bg-[#121216] hover:bg-[#1B1B21] text-[13.5px] text-[#F5F5F7] flex items-center justify-between active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>“{prompt}”</span>
            <ArrowUpRight className="w-4 h-4 text-[#E0A958]" />
          </button>
        ))}
      </div>
    </div>
  );
}

export function FilterBottomSheet({
  isOpen,
  filters,
  onChange,
  onReset,
  onApply,
  onClose,
}: {
  isOpen: boolean;
  filters: CimaFilters;
  onChange: (next: CimaFilters) => void;
  onReset: () => void;
  onApply: () => void;
  onClose: () => void;
}) {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Filters"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end md:items-center md:justify-center md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full md:max-w-[500px] max-h-[86dvh] overflow-y-auto no-scrollbar rounded-t-[28px] md:rounded-[28px] bg-[#121216] p-5 md:p-6 pb-[calc(1.25rem+env(safe-area-inset-bottom))] space-y-5 shadow-[0_32px_90px_rgba(0,0,0,0.85)]">
        <div className="w-10 h-1 rounded-full bg-[#6E6E78]/40 mx-auto md:hidden" />
        <div className="flex items-center justify-between">
          <h3 className="cima-display text-[19px] font-semibold text-[#F5F5F7]">Filters</h3>
          <button
            type="button"
            onClick={onReset}
            className="text-[12.5px] text-[#E0A958] font-medium cursor-pointer"
          >
            Reset
          </button>
        </div>

        <div>
          <p className="text-[11.5px] font-medium text-[#A1A1AA] mb-2">Type</p>
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all" as const, label: "All" },
              { id: "movie" as const, label: "Movie" },
              { id: "tv" as const, label: "TV Series" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => onChange({ ...filters, type: t.id })}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer ${
                  filters.type === t.id ? "bg-[#E0A958] text-[#08080A]" : "bg-[#1B1B21] text-[#F5F5F7]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[11.5px] font-medium text-[#A1A1AA] mb-2">Language</p>
          <div className="flex flex-wrap gap-2">
            {CIMA_FILTER_LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => onChange({ ...filters, language: l.code })}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer ${
                  filters.language === l.code ? "bg-[#E0A958] text-[#08080A]" : "bg-[#1B1B21] text-[#F5F5F7]"
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="text-[11.5px] font-medium text-[#A1A1AA] mb-2">Genre / Mood</p>
          <div className="flex flex-wrap gap-2">
            {CIMA_FILTER_MOODS.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => onChange({ ...filters, mood: m.id })}
                className={`px-3.5 py-1.5 rounded-full text-[12px] font-medium cursor-pointer ${
                  filters.mood === m.id ? "bg-[#E0A958] text-[#08080A]" : "bg-[#1B1B21] text-[#F5F5F7]"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <p className="text-[11.5px] font-medium text-[#A1A1AA] mb-2">Year</p>
            <div className="flex flex-wrap gap-1.5">
              {[
                { id: "all" as const, label: "Any" },
                { id: "2020s" as const, label: "2020s" },
                { id: "2010s" as const, label: "2010s" },
                { id: "classic" as const, label: "Classic" },
              ].map((e) => (
                <button
                  key={e.id}
                  type="button"
                  onClick={() => onChange({ ...filters, era: e.id })}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium cursor-pointer ${
                    filters.era === e.id ? "bg-[#E0A958] text-[#08080A]" : "bg-[#1B1B21] text-[#F5F5F7]"
                  }`}
                >
                  {e.label}
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-[11.5px] font-medium text-[#A1A1AA] mb-2">Min Rating</p>
            <div className="flex flex-wrap gap-1.5">
              {[0, 7.0, 8.0].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => onChange({ ...filters, minRating: r })}
                  className={`px-2.5 py-1 rounded-full text-[11.5px] font-medium cursor-pointer ${
                    filters.minRating === r ? "bg-[#E0A958] text-[#08080A]" : "bg-[#1B1B21] text-[#F5F5F7]"
                  }`}
                >
                  {r === 0 ? "Any" : `${r.toFixed(1)}+`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onApply}
          className="w-full py-3.5 rounded-full bg-[#F5F5F7] text-[#08080A] text-[13.5px] font-semibold cursor-pointer"
        >
          Apply Filters
        </button>
      </div>
    </div>
  );
}

export function ProfileBottomSheet({
  isOpen,
  displayName,
  handleLabel,
  isAuthenticated,
  counts,
  autoSaveEnabled,
  onToggleAutoSave,
  onSignIn,
  onSignOut,
  onClose,
}: {
  isOpen: boolean;
  displayName: string;
  handleLabel: string;
  isAuthenticated: boolean;
  counts: { watched: number; watchlist: number; favorites: number; diary: number };
  autoSaveEnabled: boolean;
  onToggleAutoSave: () => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onClose: () => void;
}) {
  if (!isOpen) return null;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Profile"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end md:items-center md:justify-center md:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full md:max-w-[440px] rounded-t-[28px] md:rounded-[28px] bg-[#121216] p-6 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-5 shadow-[0_32px_90px_rgba(0,0,0,0.85)]">
        <div className="w-10 h-1 rounded-full bg-[#6E6E78]/40 mx-auto md:hidden" />
        <div className="flex items-center justify-between">
          <div className="min-w-0">
            <h3 className="cima-display text-[24px] font-semibold text-[#F5F5F7] leading-none truncate">
              {displayName}
            </h3>
            <p className="text-[12.5px] text-[#A1A1AA] mt-1 truncate">{handleLabel}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="w-9 h-9 rounded-full bg-[#1B1B21] flex items-center justify-center text-[#F5F5F7] shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="p-3 rounded-2xl bg-[#1B1B21]">
            <span className="cima-display text-[18px] font-semibold text-[#E0A958] block tabular-nums">
              {counts.watched}
            </span>
            <span className="text-[10.5px] text-[#A1A1AA]">Watched</span>
          </div>
          <div className="p-3 rounded-2xl bg-[#1B1B21]">
            <span className="cima-display text-[18px] font-semibold text-[#F5F5F7] block tabular-nums">
              {counts.watchlist}
            </span>
            <span className="text-[10.5px] text-[#A1A1AA]">Watchlist</span>
          </div>
          <div className="p-3 rounded-2xl bg-[#1B1B21]">
            <span className="cima-display text-[18px] font-semibold text-[#F5F5F7] block tabular-nums">
              {counts.favorites}
            </span>
            <span className="text-[10.5px] text-[#A1A1AA]">Favorites</span>
          </div>
          <div className="p-3 rounded-2xl bg-[#1B1B21]">
            <span className="cima-display text-[18px] font-semibold text-[#F5F5F7] block tabular-nums">
              {counts.diary}
            </span>
            <span className="text-[10.5px] text-[#A1A1AA]">Diary</span>
          </div>
        </div>

        {/* Share-to-Watchlist auto-save setting */}
        <div className="p-3.5 rounded-2xl bg-[#1B1B21] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[12.5px] font-medium text-[#F5F5F7]">
              Auto-save recognized movies
            </p>
            <p className="text-[11px] text-[#A1A1AA] mt-0.5">
              High-confidence shares save directly to Watchlist
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoSaveEnabled}
            aria-label="Auto-save recognized movies"
            onClick={onToggleAutoSave}
            className={`min-w-[46px] min-h-[26px] p-1 rounded-full transition-colors relative shrink-0 cursor-pointer inline-flex items-center ${
              autoSaveEnabled ? "bg-[#E0A958]" : "bg-[#24242C]"
            }`}
          >
            <span
              className={`block w-4 h-4 rounded-full bg-[#08080A] transition-transform duration-200 ${
                autoSaveEnabled ? "translate-x-[18px]" : "translate-x-0 bg-[#F5F5F7]"
              }`}
            />
          </button>
        </div>

        {/* Secondary links keeping existing routes accessible without adding main nav tabs */}
        <div className="grid grid-cols-2 gap-2">
          <Link
            href="/share-target"
            onClick={onClose}
            className="py-2.5 px-3 rounded-2xl bg-[#1B1B21] text-[12px] font-medium text-[#F5F5F7] flex items-center justify-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5 text-[#E0A958]" />
            <span>Share Receiver</span>
          </Link>
          <Link
            href="/settings?tab=preferences"
            onClick={onClose}
            className="py-2.5 px-3 rounded-2xl bg-[#1B1B21] text-[12px] font-medium text-[#F5F5F7] flex items-center justify-center gap-1.5"
          >
            <Sliders className="w-3.5 h-3.5 text-[#A1A1AA]" />
            <span>Settings</span>
          </Link>
        </div>

        {isAuthenticated ? (
          <button
            type="button"
            onClick={onSignOut}
            className="w-full py-3 rounded-full bg-[#1B1B21] text-[12.5px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onSignIn}
            className="w-full py-3 rounded-full bg-[#F5F5F7] text-[#08080A] text-[13px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            <span>Sign In / Sync Cloud Library</span>
          </button>
        )}
      </div>
    </div>
  );
}
