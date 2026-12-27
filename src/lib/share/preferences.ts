import type { IncomingSharePayload, ShareImportRecord } from "./types";

const AUTO_SAVE_KEY_PREFIX = "cima:share:auto_save:v1:";
const SHARE_IMPORTS_KEY_PREFIX = "cima:share:imports:v1:";
const PENDING_SHARE_SESSION_KEY = "cima:share:pending:v1";
const PENDING_SHARE_LOCAL_KEY = "cima:share:pending_auth:v1";
const PROCESSED_SHARES_KEY = "cima:share:processed:v1";
const PENDING_TTL_MS = 30 * 60 * 1000; // 30 minutes
const MAX_PROCESSED_IDS = 80;
const MAX_IMPORT_RECORDS = 150;

function scopeKey(uid: string | null | undefined): string {
  if (!uid || uid === "guest-cinephile") return "guest";
  return uid;
}

export function getAutoSaveSharedKey(uid: string | null | undefined): string {
  return `${AUTO_SAVE_KEY_PREFIX}${scopeKey(uid)}`;
}

/**
 * Defaults to `true` so high-confidence shares save effortlessly to Watchlist,
 * while uncertain/ambiguous matches ALWAYS ask for confirmation.
 */
export function getAutoSaveSharedPreference(uid: string | null | undefined): boolean {
  if (typeof window === "undefined") return true;
  try {
    const raw = localStorage.getItem(getAutoSaveSharedKey(uid));
    if (raw === null) return true;
    return raw === "1" || raw === "true";
  } catch {
    return true;
  }
}

export function setAutoSaveSharedPreference(
  uid: string | null | undefined,
  enabled: boolean
): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(getAutoSaveSharedKey(uid), enabled ? "1" : "0");
    window.dispatchEvent(
      new CustomEvent("cima:auto-save-pref-change", {
        detail: { uid: scopeKey(uid), enabled },
      })
    );
  } catch {
    // Ignore storage errors
  }
}

export function getShareImportsKey(uid: string | null | undefined): string {
  return `${SHARE_IMPORTS_KEY_PREFIX}${scopeKey(uid)}`;
}

export function loadShareImportRecords(
  uid: string | null | undefined
): ShareImportRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(getShareImportsKey(uid));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ShareImportRecord[]) : [];
  } catch {
    return [];
  }
}

export function recordShareImportLocal(
  uid: string | null | undefined,
  record: ShareImportRecord
): ShareImportRecord[] {
  if (typeof window === "undefined") return [];
  const current = loadShareImportRecords(uid);
  const filtered = current.filter(
    (r) => !(r.media_type === record.media_type && r.tmdb_id === record.tmdb_id)
  );
  const next = [record, ...filtered].slice(0, MAX_IMPORT_RECORDS);
  try {
    localStorage.setItem(getShareImportsKey(uid), JSON.stringify(next));
  } catch {
    // Ignore quota errors
  }
  return next;
}

export function savePendingShareForAuth(payload: IncomingSharePayload): void {
  if (typeof window === "undefined") return;
  const wrapped = JSON.stringify({
    payload,
    savedAt: Date.now(),
  });
  try {
    sessionStorage.setItem(PENDING_SHARE_SESSION_KEY, wrapped);
  } catch {}
  try {
    // Short-lived fallback so Android Chrome OAuth full-page redirects preserve the share
    localStorage.setItem(PENDING_SHARE_LOCAL_KEY, wrapped);
  } catch {}
}

export function loadPendingShareForAuth(
  expectedShareId?: string | null
): IncomingSharePayload | null {
  if (typeof window === "undefined") return null;
  const sources = [
    () => {
      try {
        return sessionStorage.getItem(PENDING_SHARE_SESSION_KEY);
      } catch {
        return null;
      }
    },
    () => {
      try {
        return localStorage.getItem(PENDING_SHARE_LOCAL_KEY);
      } catch {
        return null;
      }
    },
  ];
  for (const getter of sources) {
    const raw = getter();
    if (!raw) continue;
    try {
      const parsed = JSON.parse(raw) as { payload?: IncomingSharePayload; savedAt?: number };
      if (!parsed?.payload || !parsed?.savedAt) continue;
      if (Date.now() - parsed.savedAt > PENDING_TTL_MS) {
        clearPendingShareForAuth();
        continue;
      }
      if (
        expectedShareId &&
        parsed.payload.shareId &&
        parsed.payload.shareId !== expectedShareId
      ) {
        continue;
      }
      return parsed.payload;
    } catch {
      continue;
    }
  }
  return null;
}

export function clearPendingShareForAuth(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.removeItem(PENDING_SHARE_SESSION_KEY);
  } catch {}
  try {
    localStorage.removeItem(PENDING_SHARE_LOCAL_KEY);
  } catch {}
}

export function hasProcessedShareId(shareId: string | undefined | null): boolean {
  if (typeof window === "undefined" || !shareId) return false;
  try {
    const raw = sessionStorage.getItem(PROCESSED_SHARES_KEY);
    if (!raw) return false;
    const list = JSON.parse(raw);
    return Array.isArray(list) && list.includes(shareId);
  } catch {
    return false;
  }
}

export function markShareIdProcessed(shareId: string | undefined | null): void {
  if (typeof window === "undefined" || !shareId) return;
  try {
    const raw = sessionStorage.getItem(PROCESSED_SHARES_KEY);
    const list: string[] = raw ? (JSON.parse(raw) as string[]) : [];
    const next = Array.isArray(list)
      ? [shareId, ...list.filter((id) => id !== shareId)].slice(0, MAX_PROCESSED_IDS)
      : [shareId];
    sessionStorage.setItem(PROCESSED_SHARES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors
  }
}
