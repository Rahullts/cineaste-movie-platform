"use client";

import { getCompositeKey } from "@/lib/media-identity";
import type { Movie } from "@/types";

const STORAGE_PREFIX = "cineaste:rec_signals:v1:";
const MAX_VISITS = 80;
const MAX_DISMISSED = 120;

export interface StoredRecommendationSignals {
  visits: Record<string, number>; // compositeKey -> visit count
  dismissed: string[]; // compositeKeys explicitly dismissed
}

const EMPTY_SIGNALS: StoredRecommendationSignals = { visits: {}, dismissed: [] };

function keyFor(uid?: string | null): string {
  return `${STORAGE_PREFIX}${uid || "guest"}`;
}

export function loadRecommendationSignals(uid?: string | null): StoredRecommendationSignals {
  if (typeof window === "undefined") return EMPTY_SIGNALS;
  try {
    const raw = window.localStorage.getItem(keyFor(uid));
    if (!raw) return EMPTY_SIGNALS;
    const parsed = JSON.parse(raw);
    return {
      visits: parsed && typeof parsed.visits === "object" && parsed.visits ? parsed.visits : {},
      dismissed: Array.isArray(parsed?.dismissed) ? parsed.dismissed.filter((x: unknown) => typeof x === "string") : [],
    };
  } catch {
    return EMPTY_SIGNALS;
  }
}

function saveRecommendationSignals(uid: string | null | undefined, next: StoredRecommendationSignals) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(keyFor(uid), JSON.stringify(next));
    window.dispatchEvent(new CustomEvent("cineaste:rec-signals-updated"));
  } catch {}
}

/**
 * Records a movie/TV detail visit (1 accidental click = weak evidence; >=2 = mild interest).
 */
export function recordDetailVisit(movie: Movie, uid?: string | null): void {
  const ck = getCompositeKey(movie);
  if (!ck) return;
  const cur = loadRecommendationSignals(uid);
  const nextVisits = { ...cur.visits, [ck]: (cur.visits[ck] || 0) + 1 };
  const keys = Object.keys(nextVisits);
  if (keys.length > MAX_VISITS) {
    // Keep highest-count / latest entries
    const keep = keys
      .sort((a, b) => (nextVisits[b] || 0) - (nextVisits[a] || 0))
      .slice(0, MAX_VISITS);
    const trimmed: Record<string, number> = {};
    for (const k of keep) trimmed[k] = nextVisits[k];
    saveRecommendationSignals(uid, { ...cur, visits: trimmed });
    return;
  }
  saveRecommendationSignals(uid, { ...cur, visits: nextVisits });
}

export function dismissRecommendationKey(compositeKey: string, uid?: string | null): void {
  if (!compositeKey) return;
  const cur = loadRecommendationSignals(uid);
  if (cur.dismissed.includes(compositeKey)) return;
  const dismissed = [compositeKey, ...cur.dismissed].slice(0, MAX_DISMISSED);
  saveRecommendationSignals(uid, { ...cur, dismissed });
}

export function clearDismissedRecommendations(uid?: string | null): void {
  const cur = loadRecommendationSignals(uid);
  saveRecommendationSignals(uid, { ...cur, dismissed: [] });
}
