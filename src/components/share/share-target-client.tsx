"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clapperboard,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Link2,
  Loader2,
  LogIn,
  RotateCcw,
  Search,
  ShieldAlert,
  Sparkles,
  Tv,
  Video,
  X,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { getTmdbImageUrl } from "@/lib/image-util";
import { getCompositeKey, getMediaType, isSameMedia } from "@/lib/media-identity";
import { cn } from "@/lib/utils";
import {
  clearPendingShareForAuth,
  getAutoSaveSharedPreference,
  hasProcessedShareId,
  loadPendingShareForAuth,
  markShareIdProcessed,
  savePendingShareForAuth,
  setAutoSaveSharedPreference,
} from "@/lib/share/preferences";
import { saveSharedMediaToWatchlist } from "@/lib/share/library-helper";
import { sanitizeControlChars } from "@/lib/share/url-utils";
import type { Movie } from "@/types";
import type {
  IncomingSharePayload,
  RecognitionConfidence,
  RecognizedCandidate,
  ShareRecognitionResponse,
} from "@/lib/share/types";

const SHARE_INBOX_CACHE = "cima-share-inbox-v1";

type UiPhase =
  | "receiving"
  | "analyzing"
  | "identifying"
  | "ready"
  | "empty"
  | "error";

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getSafeDisplayHost(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "";
  try {
    return new URL(rawUrl).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function getConfidenceLabel(conf: RecognitionConfidence, score?: number): string {
  const pct = typeof score === "number" && score > 0 ? ` · ${score}%` : "";
  switch (conf) {
    case "exact":
      return `Exact match${pct}`;
    case "high":
      return `High confidence${pct}`;
    case "medium":
      return `Needs confirmation${pct}`;
    case "none":
      return "Low confidence";
  }
}

function formatExistingStatus(status?: Movie["status"], isFavorite?: boolean): string {
  const base =
    status === "watched"
      ? "Already Watched"
      : status === "watching"
        ? "Currently Watching"
        : status === "dropped"
          ? "In Library (Dropped)"
          : "Already in Watchlist";
  return isFavorite ? `${base} · Favorited` : base;
}

function PosterThumb({
  posterPath,
  title,
  sizeClass = "w-16",
}: {
  posterPath?: string | null;
  title: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = React.useState(false);
  const url = !failed && posterPath ? getTmdbImageUrl(posterPath, "w342") : null;

  return (
    <div
      className={cn(
        "relative aspect-[2/3] rounded-2xl overflow-hidden bg-[#1B1B21] shrink-0 flex items-center justify-center",
        sizeClass
      )}
    >
      {url ? (
        <img
          src={url}
          alt={title}
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
          loading="eager"
        />
      ) : (
        <Film className="w-6 h-6 text-[#6E6E78]" />
      )}
    </div>
  );
}

async function readShareFromCacheApi(shareId: string): Promise<{
  payload: IncomingSharePayload | null;
  previewObjectUrl: string | null;
}> {
  if (typeof window === "undefined" || !("caches" in window)) {
    return { payload: null, previewObjectUrl: null };
  }
  try {
    const cache = await caches.open(SHARE_INBOX_CACHE);
    const res = await cache.match(`/_share_inbox/${shareId}`);
    if (!res) return { payload: null, previewObjectUrl: null };
    const payload = (await res.json()) as IncomingSharePayload;
    let previewObjectUrl: string | null = null;
    if (payload?.hasPreviewImage) {
      const mediaRes = await cache.match(`/_share_inbox_media/${shareId}`);
      if (mediaRes) {
        const blob = await mediaRes.blob();
        if (blob && blob.size > 0) {
          previewObjectUrl = URL.createObjectURL(blob);
        }
      }
    }
    return { payload, previewObjectUrl };
  } catch {
    return { payload: null, previewObjectUrl: null };
  }
}

async function deleteShareFromCacheApi(shareId?: string | null): Promise<void> {
  if (typeof window === "undefined" || !shareId || !("caches" in window)) return;
  try {
    const cache = await caches.open(SHARE_INBOX_CACHE);
    await cache.delete(`/_share_inbox/${shareId}`);
    await cache.delete(`/_share_inbox_media/${shareId}`);
  } catch {
    // Non-fatal
  }
}

export function ShareTargetClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, isAuthenticated, isLoaded: isUserLoaded, openAuthModal } = useUser();
  const library = useLibrary();

  const activeUid = React.useMemo(() => {
    if (!isUserLoaded) return null;
    return isAuthenticated && user?.id && user.id !== "guest-cinephile" ? user.id : null;
  }, [isUserLoaded, isAuthenticated, user?.id]);

  const [autoSaveEnabled, setAutoSaveEnabled] = React.useState(true);
  React.useEffect(() => {
    setAutoSaveEnabled(getAutoSaveSharedPreference(activeUid));
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ enabled?: boolean }>).detail;
      if (typeof detail?.enabled === "boolean") {
        setAutoSaveEnabled(detail.enabled);
      }
    };
    const onStorage = () => {
      setAutoSaveEnabled(getAutoSaveSharedPreference(activeUid));
    };
    window.addEventListener("cima:auto-save-pref-change", onCustom);
    window.addEventListener("storage", onStorage);
    return () => {
      window.removeEventListener("cima:auto-save-pref-change", onCustom);
      window.removeEventListener("storage", onStorage);
    };
  }, [activeUid]);

  const handleToggleAutoSave = () => {
    const next = !autoSaveEnabled;
    setAutoSaveEnabled(next);
    setAutoSaveSharedPreference(activeUid, next);
  };

  const [phase, setPhase] = React.useState<UiPhase>("receiving");
  const [incoming, setIncoming] = React.useState<IncomingSharePayload | null>(null);
  const [previewObjectUrl, setPreviewObjectUrl] = React.useState<string | null>(null);
  const [result, setResult] = React.useState<ShareRecognitionResponse | null>(null);
  const [errorMsg, setErrorMsg] = React.useState<string | null>(null);
  const [stepsExpanded, setStepsExpanded] = React.useState(false);

  // Per-item save feedback (keyed by compositeKey e.g. "movie:157336")
  const [savedStates, setSavedStates] = React.useState<
    Record<string, { status: "saved" | "already_in_library" | "error"; existingStatus?: Movie["status"]; isFavorite?: boolean; addedByUs?: boolean; error?: string }>
  >({});
  const [savingKeys, setSavingKeys] = React.useState<Record<string, boolean>>({});
  const [selectedMultiKeys, setSelectedMultiKeys] = React.useState<Record<string, boolean>>({});
  const [bulkSaving, setBulkSaving] = React.useState(false);

  // Manual search fallback
  const [manualQuery, setManualQuery] = React.useState("");
  const [isSearchingManual, setIsSearchingManual] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);

  const autoSaveAttemptedRef = React.useRef<string | null>(null);
  const cloudVerifiedUidRef = React.useRef<string | null>(null);
  const previewUrlRef = React.useRef<string | null>(null);
  const mountedRef = React.useRef(true);
  const [cloudReadyUid, setCloudReadyUid] = React.useState<string | null>(null);

  // Ensure authenticated cloud Library is freshly synced before auto-save duplicate checks
  // so we can never overwrite a cloud-stored `watched` / `favorite` entry during cold launch.
  React.useEffect(() => {
    if (!isUserLoaded || !isAuthenticated || !activeUid) {
      cloudVerifiedUidRef.current = null;
      setCloudReadyUid(null);
      return;
    }
    if (cloudVerifiedUidRef.current === activeUid) return;
    let active = true;
    void (async () => {
      try {
        await library.refreshLibrary();
      } catch {
        // Still proceed cautiously using loaded cache
      }
      if (active && mountedRef.current) {
        cloudVerifiedUidRef.current = activeUid;
        setCloudReadyUid(activeUid);
      }
    })();
    return () => {
      active = false;
    };
  }, [isUserLoaded, isAuthenticated, activeUid, library.refreshLibrary]);

  React.useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
      }
    };
  }, []);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2800);
  }, []);

  const lookupExistingInLibrary = React.useCallback(
    (movie: Movie): Movie | null => {
      return (library.movies || []).find((m) => isSameMedia(m, movie)) || null;
    },
    [library.movies]
  );

  // Run the actual recognition API call (no fake timers!)
  const runRecognition = React.useCallback(
    async (
      payload: IncomingSharePayload,
      opts?: { overrideQuery?: string; isManual?: boolean }
    ) => {
      if (opts?.isManual) {
        setIsSearchingManual(true);
      } else {
        setPhase("analyzing");
      }
      setErrorMsg(null);

      // Update real phase right before network dispatch
      if (!opts?.isManual) {
        setPhase("identifying");
      }

      try {
        const res = await fetch("/api/share-recognize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          cache: "no-store",
          body: JSON.stringify({
            shareId: payload.shareId,
            title: payload.title || "",
            text: payload.text || "",
            url: payload.url || "",
            mediaMeta: payload.mediaMeta || [],
            overrideQuery: opts?.overrideQuery || undefined,
          }),
        });

        const data = await res.json().catch(() => null);
        if (!mountedRef.current) return;

        if (!res.ok || data?.error) {
          setErrorMsg(data?.error || "Could not analyze this shared item.");
          if (!opts?.isManual) {
            setPhase("error");
          }
          return;
        }

        const typed = data as ShareRecognitionResponse;
        setResult(typed);
        if (!opts?.isManual) {
          const defaultSearch =
            typed.extractedQueries[0] ||
            typed.preview.metadataTitle ||
            typed.preview.title ||
            "";
          setManualQuery(defaultSearch);
        }

        // Pre-select matched items for multi-title lists (excluding ones already in Library)
        if (typed.isMultiTitle && typed.multiItems.length > 0) {
          const initialSel: Record<string, boolean> = {};
          for (const g of typed.multiItems) {
            if (!g.bestMatch) continue;
            const k = getCompositeKey(g.bestMatch.movie);
            initialSel[k] = true;
          }
          setSelectedMultiKeys(initialSel);
        }

        setPhase("ready");
      } catch {
        if (!mountedRef.current) return;
        setErrorMsg("Network error while identifying this movie. Check your connection and try again.");
        if (!opts?.isManual) setPhase("error");
      } finally {
        if (mountedRef.current && opts?.isManual) {
          setIsSearchingManual(false);
        }
      }
    },
    []
  );

  // Hydrate incoming share once on mount from SW Cache API / server cookie / query / pending auth
  React.useEffect(() => {
    let active = true;

    const loadIncoming = async () => {
      setPhase("receiving");
      const shareId = searchParams.get("shareId")?.trim() || "";
      const errParam = searchParams.get("error")?.trim() || "";
      const qTitle = sanitizeControlChars(searchParams.get("title") || "", 500);
      const qText = sanitizeControlChars(searchParams.get("text") || "", 4000);
      const qUrl = sanitizeControlChars(searchParams.get("url") || "", 2048);

      if (errParam) {
        setErrorMsg(
          errParam === "unsupported_content_type"
            ? "Unsupported share format received. Paste a movie link or title below."
            : "Could not read the incoming share payload. Search manually below."
        );
        setPhase("empty");
        return;
      }

      let found: IncomingSharePayload | null = null;
      let objectUrl: string | null = null;

      if (shareId) {
        // 1. Primary: Service Worker Cache API inbox
        const fromSw = await readShareFromCacheApi(shareId);
        if (fromSw.payload) {
          found = fromSw.payload;
          objectUrl = fromSw.previewObjectUrl;
        }

        // 2. Fallback: Server-side httpOnly cookie (when SW wasn't active)
        if (!found) {
          try {
            const srvRes = await fetch(`/api/share-target?shareId=${encodeURIComponent(shareId)}`, {
              cache: "no-store",
            });
            if (srvRes.ok) {
              const srvJson = await srvRes.json().catch(() => null);
              if (srvJson?.payload) {
                found = srvJson.payload as IncomingSharePayload;
              }
            }
          } catch {
            // Fall through to pending auth storage
          }
        }

        // 3. Fallback: Preserved payload during authentication / reload
        if (!found) {
          found = loadPendingShareForAuth(shareId);
        }
      } else if (qTitle || qText || qUrl) {
        found = {
          shareId: `q-${Date.now().toString(36)}`,
          title: qTitle,
          text: qText,
          url: qUrl,
          source: "query",
          receivedAt: new Date().toISOString(),
        };
      } else {
        // Check if returning from sign-in without shareId in URL
        found = loadPendingShareForAuth();
      }

      if (!active) {
        if (objectUrl) URL.revokeObjectURL(objectUrl);
        return;
      }

      if (!found || (!found.title && !found.text && !found.url && (!found.mediaMeta || found.mediaMeta.length === 0))) {
        setPhase("empty");
        return;
      }

      // Preserve payload across auth redirects until explicitly saved or dismissed
      savePendingShareForAuth(found);

      if (objectUrl) {
        previewUrlRef.current = objectUrl;
        setPreviewObjectUrl(objectUrl);
      }
      setIncoming(found);
      await runRecognition(found);
    };

    void loadIncoming();

    return () => {
      active = false;
    };
  }, [searchParams, runRecognition]);

  // Save a single candidate safely (never overwrites watched/favorite/rating/diary!)
  const handleSaveCandidate = React.useCallback(
    async (
      cand: RecognizedCandidate,
      opts?: { silent?: boolean; isAuto?: boolean }
    ) => {
      const k = getCompositeKey(cand.movie);
      setSavingKeys((prev) => ({ ...prev, [k]: true }));

      const existing = lookupExistingInLibrary(cand.movie);
      if (existing) {
        setSavedStates((prev) => ({
          ...prev,
          [k]: {
            status: "already_in_library",
            existingStatus: existing.status,
            isFavorite: Boolean(existing.is_favorite),
            addedByUs: false,
          },
        }));
        setSavingKeys((prev) => ({ ...prev, [k]: false }));
        if (!opts?.silent) {
          showToast(`${cand.movie.title} is already in your Library`);
        }
        return "already_in_library" as const;
      }

      const outcome = await saveSharedMediaToWatchlist({
        library,
        userId: activeUid,
        isAuthenticated,
        movie: cand.movie,
        sourceUrl: result?.sourceUrl || incoming?.url || null,
        sourcePlatform: result?.platform || "text",
        extractedTitle: cand.matchedQuery || cand.movie.title,
        confidence: cand.confidence,
        shareId: incoming?.shareId,
      });

      setSavingKeys((prev) => ({ ...prev, [k]: false }));

      if (outcome.status === "saved") {
        setSavedStates((prev) => ({
          ...prev,
          [k]: { status: "saved", addedByUs: true },
        }));
        if (!opts?.silent) {
          showToast(
            opts?.isAuto
              ? `Auto-saved "${cand.movie.title}" to Watchlist`
              : `Saved "${cand.movie.title}" to Watchlist`
          );
        }
        return "saved" as const;
      }

      if (outcome.status === "already_in_library") {
        setSavedStates((prev) => ({
          ...prev,
          [k]: {
            status: "already_in_library",
            existingStatus: outcome.existingStatus,
            isFavorite: outcome.isFavorite,
            addedByUs: false,
          },
        }));
        return "already_in_library" as const;
      }

      setSavedStates((prev) => ({
        ...prev,
        [k]: { status: "error", error: outcome.error },
      }));
      if (!opts?.silent) {
        showToast(outcome.error || "Could not save title");
      }
      return "error" as const;
    },
    [library, activeUid, isAuthenticated, result, incoming, lookupExistingInLibrary, showToast]
  );

  // Undo only entries added during THIS share session (never removes pre-existing records!)
  const handleUndoSave = React.useCallback(
    async (cand: RecognizedCandidate) => {
      const k = getCompositeKey(cand.movie);
      const entry = savedStates[k];
      if (!entry?.addedByUs) return;

      const tmdbId = Number(cand.movie.tmdb_id || cand.movie.id);
      const res = await library.removeFromWatchlist(tmdbId, getMediaType(cand.movie));
      if (res.ok) {
        setSavedStates((prev) => {
          const copy = { ...prev };
          delete copy[k];
          return copy;
        });
        showToast(`Removed "${cand.movie.title}" from Watchlist`);
      } else {
        showToast(res.error || "Could not undo save");
      }
    },
    [savedStates, library, showToast]
  );

  // Clean up transient inbox caches after successful completion
  const cleanupTransientShare = React.useCallback(async (shareId?: string | null) => {
    clearPendingShareForAuth();
    await deleteShareFromCacheApi(shareId);
    if (shareId) {
      fetch("/api/share-target", { method: "DELETE" }).catch(() => {});
    }
  }, []);

  // Auto-save high-confidence matches ONCE per unique shareId when user enabled Auto-save
  React.useEffect(() => {
    if (phase !== "ready" || !result || !incoming) return;
    if (!isUserLoaded || !library.isLoaded) return;
    if (!autoSaveEnabled) return;

    const dedupeKey = incoming.shareId || incoming.fingerprint || "";
    if (!dedupeKey || autoSaveAttemptedRef.current === dedupeKey) return;
    if (hasProcessedShareId(dedupeKey)) {
      autoSaveAttemptedRef.current = dedupeKey;
      // Reflect existing library status cleanly without double-running
      if (result.topMatch) {
        const ex = lookupExistingInLibrary(result.topMatch.movie);
        if (ex) {
          setSavedStates((prev) => ({
            ...prev,
            [getCompositeKey(result.topMatch!.movie)]: {
              status: "already_in_library",
              existingStatus: ex.status,
              isFavorite: Boolean(ex.is_favorite),
            },
          }));
        }
      }
      return;
    }

    // For guest users who haven't signed in, do NOT silently auto-save to cloud;
    // show confirmation preview + Sign in CTA so they control cloud vs local save!
    if (!isAuthenticated || !activeUid || cloudReadyUid !== activeUid) return;

    if (result.isMultiTitle && result.multiItems.length > 0) {
      const autoEligible = result.multiItems
        .map((g) => g.bestMatch)
        .filter(
          (m): m is RecognizedCandidate =>
            Boolean(m) && (m!.confidence === "exact" || m!.confidence === "high")
        );
      if (autoEligible.length === 0) return;

      autoSaveAttemptedRef.current = dedupeKey;
      markShareIdProcessed(dedupeKey);
      void (async () => {
        let added = 0;
        for (const cand of autoEligible) {
          const outcome = await handleSaveCandidate(cand, { silent: true, isAuto: true });
          if (outcome === "saved") added += 1;
        }
        if (added > 0) {
          showToast(`Auto-saved ${added} title${added > 1 ? "s" : ""} to Watchlist`);
        }
        void cleanupTransientShare(incoming.shareId);
      })();
      return;
    }

    if (
      result.status === "matched" &&
      result.topMatch &&
      (result.confidence === "exact" || result.confidence === "high")
    ) {
      autoSaveAttemptedRef.current = dedupeKey;
      markShareIdProcessed(dedupeKey);
      void (async () => {
        await handleSaveCandidate(result.topMatch!, { isAuto: true });
        void cleanupTransientShare(incoming.shareId);
      })();
    }
  }, [
    phase,
    result,
    incoming,
    isUserLoaded,
    library.isLoaded,
    autoSaveEnabled,
    isAuthenticated,
    activeUid,
    cloudReadyUid,
    handleSaveCandidate,
    lookupExistingInLibrary,
    cleanupTransientShare,
    showToast,
  ]);

  // Bulk save selected multi-title items
  const handleSaveSelectedMulti = async () => {
    if (!result?.multiItems?.length) return;
    const targets = result.multiItems
      .map((g) => g.bestMatch)
      .filter((m): m is RecognizedCandidate => {
        if (!m) return false;
        const k = getCompositeKey(m.movie);
        return Boolean(selectedMultiKeys[k]);
      });

    if (targets.length === 0) return;
    setBulkSaving(true);
    let savedCount = 0;
    let existingCount = 0;
    for (const cand of targets) {
      const outcome = await handleSaveCandidate(cand, { silent: true });
      if (outcome === "saved") savedCount += 1;
      else if (outcome === "already_in_library") existingCount += 1;
    }
    setBulkSaving(false);
    if (incoming?.shareId) {
      markShareIdProcessed(incoming.shareId);
      void cleanupTransientShare(incoming.shareId);
    }
    if (savedCount > 0 && existingCount > 0) {
      showToast(`Saved ${savedCount} new · ${existingCount} already in Library`);
    } else if (savedCount > 0) {
      showToast(`Saved ${savedCount} title${savedCount > 1 ? "s" : ""} to Watchlist`);
    } else if (existingCount > 0) {
      showToast(`All ${existingCount} selected titles are already in your Library`);
    }
  };

  const handleManualSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = manualQuery.trim();
    if (!q) return;
    const basePayload: IncomingSharePayload = incoming || {
      shareId: `manual-${Date.now().toString(36)}`,
      title: q,
      source: "manual",
      receivedAt: new Date().toISOString(),
    };
    void runRecognition(basePayload, { overrideQuery: q, isManual: true });
  };

  const handleDismissAndHome = async () => {
    await cleanupTransientShare(incoming?.shareId);
    router.push("/dashboard");
  };

  const selectedMultiCount = React.useMemo(() => {
    if (!result?.multiItems) return 0;
    return result.multiItems.reduce((acc, g) => {
      if (!g.bestMatch) return acc;
      const k = getCompositeKey(g.bestMatch.movie);
      const ex = lookupExistingInLibrary(g.bestMatch.movie);
      const st = savedStates[k]?.status;
      if (selectedMultiKeys[k] && !ex && st !== "saved" && st !== "already_in_library") {
        return acc + 1;
      }
      return acc;
    }, 0);
  }, [result, selectedMultiKeys, lookupExistingInLibrary, savedStates]);

  const totalSelectableMulti = React.useMemo(() => {
    if (!result?.multiItems) return 0;
    return result.multiItems.filter((g) => Boolean(g.bestMatch)).length;
  }, [result]);

  const toggleSelectAllMulti = () => {
    if (!result?.multiItems) return;
    const allSelected = result.multiItems
      .filter((g) => Boolean(g.bestMatch))
      .every((g) => Boolean(selectedMultiKeys[getCompositeKey(g.bestMatch!.movie)]));
    const next: Record<string, boolean> = {};
    for (const g of result.multiItems) {
      if (!g.bestMatch) continue;
      next[getCompositeKey(g.bestMatch.movie)] = !allSelected;
    }
    setSelectedMultiKeys(next);
  };

  const sourceHost = getSafeDisplayHost(result?.sourceUrl || incoming?.url);
  const topCandidate = result?.topMatch || null;
  const topKey = topCandidate ? getCompositeKey(topCandidate.movie) : "";
  const topExisting = topCandidate ? lookupExistingInLibrary(topCandidate.movie) : null;
  const topState = topKey ? savedStates[topKey] : undefined;

  const getCimaDetailHref = (movie: Movie) =>
    `/dashboard?open=${getMediaType(movie)}:${Number(movie.tmdb_id || movie.id)}`;

  return (
    <div className="min-h-[100dvh] w-full bg-[#08080A] cima-body antialiased text-[#F5F5F7] selection:bg-[#E0A958]/30 overflow-x-clip">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed -top-28 left-1/2 -translate-x-1/2 w-[min(92vw,600px)] h-64 rounded-full bg-[#E0A958]/8 blur-[120px]"
      />
      <main className="relative z-10 w-full max-w-[540px] mx-auto px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(2.5rem,env(safe-area-inset-bottom))] flex flex-col gap-4">
          {/* Top Header */}
          <header className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-full bg-[#1B1B21] flex items-center justify-center shrink-0">
                <Clapperboard className="w-4 h-4 text-[#E0A958]" />
              </div>
              <div className="min-w-0">
                <p className="cima-display text-[15px] font-semibold tracking-tight leading-tight text-[#F5F5F7]">
                  Received by CIMA
                </p>
                <p className="text-[11px] text-[#A1A1AA] truncate">
                  {result
                    ? `${result.platformLabel}${result.contentKind !== "text" && result.contentKind !== "link" ? ` · ${result.contentKind.replace("_", " ")}` : ""}`
                    : incoming?.url
                      ? getSafeDisplayHost(incoming.url) || "Shared link"
                      : "Share-to-Watchlist"}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => void handleDismissAndHome()}
              aria-label="Close and return home"
              className="w-10 h-10 rounded-full bg-[#1B1B21] hover:bg-[#24242C] flex items-center justify-center text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </header>

          {/* Incoming Shared Source Preview Card */}
          {incoming && (incoming.title || incoming.text || incoming.url || (incoming.mediaMeta && incoming.mediaMeta.length > 0)) && (
            <section
              aria-label="Shared content preview"
              className="rounded-[24px] bg-[#121216] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B21] text-[11px] font-medium text-[#F5F5F7]">
                  <Link2 className="w-3 h-3 text-[#E0A958]" />
                  <span>{result?.platformLabel || sourceHost || "Shared message"}</span>
                </span>
                {result?.sourceUrl && (
                  <a
                    href={result.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="inline-flex items-center gap-1 text-[11px] text-[#A1A1AA] hover:text-[#F5F5F7] transition-colors"
                  >
                    <span>Open source</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </div>

              {(result?.preview.metadataTitle || incoming.title) && (
                <p className="text-[13px] font-medium text-[#F5F5F7] leading-snug line-clamp-2">
                  {result?.preview.metadataTitle || incoming.title}
                </p>
              )}

              {incoming.text && incoming.text !== incoming.url && (
                <p className="text-[12.5px] text-[#A1A1AA] leading-relaxed line-clamp-4 whitespace-pre-line">
                  {incoming.text}
                </p>
              )}

              {result?.preview.episodeHint && (
                <p className="text-[11px] font-medium text-[#E0A958]">
                  Episode clue: {result.preview.episodeHint}
                </p>
              )}

              {previewObjectUrl && (
                <div className="rounded-2xl overflow-hidden bg-[#1B1B21] max-h-40 flex items-center justify-center">
                  <img
                    src={previewObjectUrl}
                    alt="Shared media preview"
                    className="max-h-40 w-auto object-contain"
                  />
                </div>
              )}

              {incoming.mediaMeta && incoming.mediaMeta.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {incoming.mediaMeta.map((f, idx) => (
                    <span
                      key={`${f.name}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#1B1B21] text-[11px] text-[#A1A1AA]"
                    >
                      {f.kind === "video" ? (
                        <Video className="w-3 h-3" />
                      ) : (
                        <ImageIcon className="w-3 h-3" />
                      )}
                      <span className="truncate max-w-[160px]">{f.name}</span>
                      {f.size > 0 && <span className="opacity-70">{formatBytes(f.size)}</span>}
                    </span>
                  ))}
                </div>
              )}

              {result?.creatorIgnored && result.creatorIgnored.length > 0 && (
                <p className="text-[10.5px] text-[#6E6E78]">
                  Ignored creator handle(s): {result.creatorIgnored.join(", ")}
                </p>
              )}
            </section>
          )}

          {/* Guest Auth Preservation Notice */}
          {isUserLoaded && !isAuthenticated && incoming && phase !== "empty" && (
            <div className="rounded-[22px] bg-[#1B1B21] p-3.5 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium text-[#F5F5F7]">
                  Sign in to sync to cloud Library
                </p>
                <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                  Your share stays preserved, or save locally below.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (incoming) savePendingShareForAuth(incoming);
                  openAuthModal("signin");
                }}
                className="min-h-[38px] px-3.5 rounded-full bg-[#F5F5F7] text-[#08080A] text-[12px] font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign in</span>
              </button>
            </div>
          )}

          {/* LIVE REAL PROCESSING STATES (NO FAKE ANIMATIONS) */}
          {(phase === "receiving" || phase === "analyzing" || phase === "identifying") && (
            <section
              role="status"
              aria-live="polite"
              className="rounded-[24px] bg-[#121216] p-7 flex flex-col items-center text-center gap-4"
            >
              <Loader2 className="w-7 h-7 text-[#E0A958] animate-spin" />
              <div className="space-y-1">
                <h1 className="cima-display text-[18px] font-semibold text-[#F5F5F7]">
                  {phase === "receiving"
                    ? "Receiving shared content"
                    : phase === "analyzing"
                      ? "Analysing content"
                      : "Identifying movie"}
                </h1>
                <p className="text-[12.5px] text-[#A1A1AA]">
                  {phase === "receiving"
                    ? "Reading the link, caption, and metadata passed to CIMA."
                    : phase === "analyzing"
                      ? "Checking source platform and extracting title signals."
                      : "Matching against the CIMA catalogue and metadata sources."}
                </p>
              </div>
            </section>
          )}

          {/* ERROR STATE */}
          {phase === "error" && (
            <section
              role="alert"
              className="rounded-[24px] bg-rose-500/12 p-5 space-y-3"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-[#F5F5F7]">
                    Recognition paused
                  </p>
                  <p className="text-[12.5px] text-[#A1A1AA] mt-1">
                    {errorMsg || "Unable to reach recognition service right now."}
                  </p>
                </div>
              </div>
              {incoming && (
                <button
                  type="button"
                  onClick={() => void runRecognition(incoming)}
                  className="min-h-[42px] px-5 rounded-full bg-[#1B1B21] text-[#F5F5F7] text-xs font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </section>
          )}

          {/* EMPTY DIRECT VISIT STATE */}
          {phase === "empty" && (
            <section className="rounded-[24px] bg-[#121216] p-6 space-y-4 text-center">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#1B1B21] flex items-center justify-center">
                <Sparkles className="w-5 h-5 text-[#E0A958]" />
              </div>
              <div className="space-y-1">
                <h1 className="cima-display text-[20px] font-semibold text-[#F5F5F7]">
                  Share any movie to CIMA
                </h1>
                <p className="text-[13px] text-[#A1A1AA] leading-relaxed">
                  Install CIMA on Android and tap Share from Instagram, YouTube, WhatsApp, Telegram, X, LinkedIn, or Facebook — or paste a link or title below.
                </p>
              </div>
              {errorMsg && (
                <p className="text-xs text-rose-400">{errorMsg}</p>
              )}
            </section>
          )}

          {/* PLATFORM NOTE */}
          {phase === "ready" && result?.platformNote && (
            <div className="rounded-[20px] bg-[#1B1B21] px-4 py-3 text-[12px] text-[#A1A1AA] leading-relaxed flex items-start gap-2.5">
              {result.accessibility === "blocked" ? (
                <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-[#E0A958] shrink-0 mt-0.5" />
              )}
              <span>{result.platformNote}</span>
            </div>
          )}

          {phase === "ready" && result?.tvSearchLimited && (
            <div className="rounded-[20px] bg-[#1B1B21] px-4 py-2.5 text-[11.5px] text-[#A1A1AA]">
              Live TV series matching requires server TMDB credentials (`TMDB_API_KEY` or `TMDB_READ_ACCESS_TOKEN`). Movie matches are still available.
            </div>
          )}

          {/* CASE A: SINGLE HIGH / EXACT MATCH */}
          {phase === "ready" && result && !result.isMultiTitle && result.status === "matched" && topCandidate && (
            <section className="rounded-[26px] bg-[#121216] p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                {topState?.status === "saved" ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0A958]/15 text-[#E0A958] text-[11.5px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Saved to Watchlist</span>
                  </span>
                ) : topState?.status === "already_in_library" || topExisting ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1B1B21] text-[#F5F5F7] text-[11.5px] font-semibold">
                    <BookmarkCheck className="w-3.5 h-3.5 text-[#E0A958]" />
                    <span>
                      {formatExistingStatus(
                        topState?.existingStatus ?? topExisting?.status,
                        topState?.isFavorite ?? topExisting?.is_favorite
                      )}
                    </span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E0A958]/15 text-[#E0A958] text-[11.5px] font-semibold">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Match found</span>
                  </span>
                )}

                <span className="text-[11px] font-medium text-[#A1A1AA] tabular-nums">
                  {getConfidenceLabel(topCandidate.confidence, topCandidate.score)}
                </span>
              </div>

              <div className="flex gap-4 items-start">
                <PosterThumb
                  posterPath={topCandidate.movie.poster_path}
                  title={topCandidate.movie.title}
                  sizeClass="w-24"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <h1 className="cima-display text-[22px] font-semibold leading-tight text-[#F5F5F7]">
                    {topCandidate.movie.title}
                  </h1>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-[#A1A1AA]">
                    {topCandidate.releaseYear && <span>{topCandidate.releaseYear}</span>}
                    {topCandidate.originalLanguage && (
                      <span className="uppercase">{topCandidate.originalLanguage}</span>
                    )}
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#1B1B21] text-[10.5px] font-medium text-[#F5F5F7]">
                      {topCandidate.mediaType === "tv" ? (
                        <>
                          <Tv className="w-3 h-3" />
                          <span>Series</span>
                        </>
                      ) : (
                        <>
                          <Film className="w-3 h-3" />
                          <span>Movie</span>
                        </>
                      )}
                    </span>
                  </div>
                  {topCandidate.director && (
                    <p className="text-[12px] text-[#A1A1AA]">
                      Dir. {topCandidate.director}
                    </p>
                  )}
                  {topCandidate.movie.overview && (
                    <p className="text-[12px] text-[#F5F5F7]/75 leading-relaxed line-clamp-3 pt-1">
                      {topCandidate.movie.overview}
                    </p>
                  )}
                </div>
              </div>

              {topCandidate.reasons.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {topCandidate.reasons.map((r, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-full bg-[#1B1B21] text-[10.5px] text-[#A1A1AA]"
                    >
                      {r}
                    </span>
                  ))}
                </div>
              )}

              {topState?.status === "error" && (
                <p className="text-xs text-rose-400">{topState.error}</p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {topState?.status === "saved" ? (
                  <>
                    <Link
                      href="/library?tab=watchlist"
                      className="flex-1 min-h-[44px] px-4 rounded-full bg-[#F5F5F7] text-[#08080A] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <Check className="w-4 h-4" />
                      <span>Open Watchlist</span>
                    </Link>
                    <Link
                      href={getCimaDetailHref(topCandidate.movie)}
                      className="min-h-[44px] px-4 rounded-full bg-[#1B1B21] text-[#F5F5F7] text-[12.5px] font-medium inline-flex items-center justify-center"
                    >
                      Details
                    </Link>
                    {topState.addedByUs && (
                      <button
                        type="button"
                        onClick={() => void handleUndoSave(topCandidate)}
                        className="min-h-[44px] px-3.5 rounded-full bg-[#1B1B21] text-[#A1A1AA] hover:text-[#F5F5F7] text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Undo</span>
                      </button>
                    )}
                  </>
                ) : topState?.status === "already_in_library" || topExisting ? (
                  <>
                    <Link
                      href={getCimaDetailHref(topCandidate.movie)}
                      className="flex-1 min-h-[44px] px-4 rounded-full bg-[#F5F5F7] text-[#08080A] text-[12.5px] font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <span>View in CIMA</span>
                    </Link>
                    <Link
                      href="/library"
                      className="min-h-[44px] px-4 rounded-full bg-[#1B1B21] text-[#F5F5F7] text-[12.5px] font-medium inline-flex items-center justify-center"
                    >
                      Library
                    </Link>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      disabled={Boolean(savingKeys[topKey])}
                      onClick={() => {
                        void (async () => {
                          await handleSaveCandidate(topCandidate);
                          if (incoming?.shareId) {
                            markShareIdProcessed(incoming.shareId);
                            void cleanupTransientShare(incoming.shareId);
                          }
                        })();
                      }}
                      className="flex-1 min-h-[44px] px-4 rounded-full bg-[#F5F5F7] text-[#08080A] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                    >
                      {savingKeys[topKey] ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Bookmark className="w-4 h-4" />
                      )}
                      <span>Add to Watchlist</span>
                    </button>
                    <Link
                      href={getCimaDetailHref(topCandidate.movie)}
                      className="min-h-[44px] px-4 rounded-full bg-[#1B1B21] text-[#F5F5F7] text-[12.5px] font-medium inline-flex items-center justify-center"
                    >
                      Details
                    </Link>
                  </>
                )}
              </div>

              {topState?.status === "saved" && (
                <p className="text-[11px] text-[#6E6E78]">
                  Source {result.sourceUrl ? `(${getSafeDisplayHost(result.sourceUrl)})` : `(${result.platformLabel})`} and import date recorded.
                </p>
              )}
            </section>
          )}

          {/* CASE B: MULTIPLE MOVIE RECOMMENDATIONS LIST */}
          {phase === "ready" && result?.isMultiTitle && result.multiItems.length > 0 && (
            <section className="rounded-[26px] bg-[#121216] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h1 className="cima-display text-[18px] font-semibold text-[#F5F5F7]">
                    Multiple recommendations
                  </h1>
                  <p className="text-[12px] text-[#A1A1AA]">
                    {totalSelectableMulti} matched from {result.extractedQueries.length} detected titles
                  </p>
                </div>
                {totalSelectableMulti > 0 && (
                  <button
                    type="button"
                    onClick={toggleSelectAllMulti}
                    className="min-h-[36px] px-3 rounded-full bg-[#1B1B21] text-[11.5px] font-semibold text-[#F5F5F7] cursor-pointer shrink-0"
                  >
                    {selectedMultiCount === 0 ? "Select All" : "Toggle All"}
                  </button>
                )}
              </div>

              <div className="space-y-2.5">
                {result.multiItems.map((group, idx) => {
                  const match = group.bestMatch;
                  if (!match) {
                    return (
                      <div
                        key={`${group.query}-${idx}`}
                        className="rounded-2xl bg-[#1B1B21]/60 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-[13px] font-medium text-[#A1A1AA] truncate">
                            {group.query}
                          </p>
                          <p className="text-[11px] text-[#6E6E78]">
                            No confident match found
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setManualQuery(group.query)}
                          className="text-[11.5px] font-semibold text-[#E0A958] shrink-0 cursor-pointer"
                        >
                          Search
                        </button>
                      </div>
                    );
                  }

                  const k = getCompositeKey(match.movie);
                  const checked = Boolean(selectedMultiKeys[k]);
                  const existing = lookupExistingInLibrary(match.movie);
                  const state = savedStates[k];
                  const isDone =
                    state?.status === "saved" ||
                    state?.status === "already_in_library" ||
                    Boolean(existing);

                  return (
                    <div
                      key={k}
                      className={cn(
                        "rounded-2xl p-3 flex items-center gap-3 transition-colors",
                        isDone ? "bg-[#1B1B21]/60" : checked ? "bg-[#1B1B21]" : "bg-[#1B1B21]/40"
                      )}
                    >
                      <button
                        type="button"
                        disabled={isDone}
                        aria-label={`Select ${match.movie.title}`}
                        aria-pressed={checked}
                        onClick={() =>
                          setSelectedMultiKeys((prev) => ({ ...prev, [k]: !prev[k] }))
                        }
                        className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center shrink-0 transition-colors cursor-pointer disabled:opacity-70",
                          isDone || checked
                            ? "bg-[#E0A958] text-[#08080A]"
                            : "bg-[#24242C] text-[#A1A1AA]"
                        )}
                      >
                        {(isDone || checked) && <Check className="w-3.5 h-3.5 stroke-[2.75]" />}
                      </button>

                      <PosterThumb
                        posterPath={match.movie.poster_path}
                        title={match.movie.title}
                        sizeClass="w-11"
                      />

                      <div className="flex-1 min-w-0">
                        <Link
                          href={getCimaDetailHref(match.movie)}
                          className="text-[13.5px] font-semibold text-[#F5F5F7] truncate block hover:underline"
                        >
                          {match.movie.title}
                        </Link>
                        <p className="text-[11px] text-[#A1A1AA] truncate">
                          {[
                            match.releaseYear,
                            match.originalLanguage?.toUpperCase(),
                            match.mediaType === "tv" ? "Series" : "Movie",
                            `${match.score}%`,
                          ]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                        {(state?.status === "saved" || state?.status === "already_in_library" || existing) && (
                          <p className="text-[10.5px] font-medium text-[#E0A958] mt-0.5">
                            {state?.status === "saved"
                              ? "Saved to Watchlist"
                              : formatExistingStatus(
                                  state?.existingStatus ?? existing?.status,
                                  state?.isFavorite ?? existing?.is_favorite
                                )}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {selectedMultiCount > 0 ? (
                <button
                  type="button"
                  disabled={bulkSaving}
                  onClick={() => void handleSaveSelectedMulti()}
                  className="w-full min-h-[46px] px-5 rounded-full bg-[#F5F5F7] text-[#08080A] text-[13px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                >
                  {bulkSaving ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Bookmark className="w-4 h-4" />
                  )}
                  <span>Add Selected ({selectedMultiCount}) to Watchlist</span>
                </button>
              ) : (
                <Link
                  href="/library?tab=watchlist"
                  className="w-full min-h-[44px] px-5 rounded-full bg-[#1B1B21] text-[#F5F5F7] text-[13px] font-semibold inline-flex items-center justify-center gap-2"
                >
                  <BookmarkCheck className="w-4 h-4 text-[#E0A958]" />
                  <span>View Watchlist</span>
                </Link>
              )}
            </section>
          )}

          {/* CASE C: AMBIGUOUS MATCHES */}
          {phase === "ready" &&
            result &&
            !result.isMultiTitle &&
            result.status === "ambiguous" &&
            result.candidates.length > 0 && (
              <section className="rounded-[26px] bg-[#121216] p-5 space-y-4">
                <div>
                  <h1 className="cima-display text-[18px] font-semibold text-[#F5F5F7]">
                    Multiple possible matches
                  </h1>
                  <p className="text-[12px] text-[#A1A1AA] mt-0.5">
                    To avoid saving the wrong remake, language version, or title, confirm which one you meant.
                  </p>
                </div>

                <div className="space-y-2.5">
                  {result.candidates.map((cand) => {
                    const k = getCompositeKey(cand.movie);
                    const existing = lookupExistingInLibrary(cand.movie);
                    const st = savedStates[k];
                    const isSaved = st?.status === "saved" || st?.status === "already_in_library" || Boolean(existing);

                    return (
                      <div
                        key={k}
                        className="rounded-2xl bg-[#1B1B21] p-3 flex items-center gap-3"
                      >
                        <PosterThumb
                          posterPath={cand.movie.poster_path}
                          title={cand.movie.title}
                          sizeClass="w-12"
                        />
                        <div className="flex-1 min-w-0 space-y-0.5">
                          <Link
                            href={getCimaDetailHref(cand.movie)}
                            className="text-[13.5px] font-semibold text-[#F5F5F7] truncate block hover:underline"
                          >
                            {cand.movie.title}
                          </Link>
                          <p className="text-[11px] text-[#A1A1AA] truncate">
                            {[
                              cand.releaseYear,
                              cand.originalLanguage?.toUpperCase(),
                              cand.mediaType === "tv" ? "Series" : "Movie",
                              `${cand.score}%`,
                            ]
                              .filter(Boolean)
                              .join(" · ")}
                          </p>
                          {cand.director && (
                            <p className="text-[11px] text-[#A1A1AA] truncate">
                              Dir. {cand.director}
                            </p>
                          )}
                          {cand.reasons[0] && (
                            <p className="text-[10.5px] text-[#6E6E78] truncate">
                              {cand.reasons[0]}
                            </p>
                          )}
                        </div>

                        <button
                          type="button"
                          disabled={isSaved || Boolean(savingKeys[k])}
                          onClick={() => {
                            void (async () => {
                              await handleSaveCandidate(cand);
                              if (incoming?.shareId) {
                                markShareIdProcessed(incoming.shareId);
                                void cleanupTransientShare(incoming.shareId);
                              }
                            })();
                          }}
                          className={cn(
                            "min-h-[38px] px-3 rounded-full text-[11.5px] font-semibold shrink-0 inline-flex items-center gap-1 cursor-pointer disabled:cursor-default",
                            isSaved
                              ? "bg-[#24242C] text-[#E0A958]"
                              : "bg-[#F5F5F7] text-[#08080A]"
                          )}
                        >
                          {savingKeys[k] ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : isSaved ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>{st?.status === "saved" ? "Saved" : "In Library"}</span>
                            </>
                          ) : (
                            <>
                              <Bookmark className="w-3.5 h-3.5" />
                              <span>Save</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

          {/* CASE D: NO MATCH / INACCESSIBLE / UNSUPPORTED */}
          {phase === "ready" &&
            result &&
            (result.status === "no_match" ||
              result.status === "inaccessible" ||
              result.status === "unsupported") && (
              <section className="rounded-[24px] bg-[#121216] p-5 space-y-2">
                <h1 className="cima-display text-[18px] font-semibold text-[#F5F5F7]">
                  {result.status === "unsupported"
                    ? "Unsupported or unsafe link"
                    : result.status === "inaccessible"
                      ? "Content unavailable"
                      : "No movie identified"}
                </h1>
                <p className="text-[12.5px] text-[#A1A1AA] leading-relaxed">
                  {result.status === "unsupported"
                    ? "CIMA blocked this URL for safety. You can still search the movie or series manually below."
                    : result.status === "inaccessible"
                      ? "This platform or private post didn't expose readable movie text. Enter the title below — your original source link stays attached."
                      : "We couldn't find a confident match from the shared text. Refine the title below to search the catalogue directly."}
                </p>
              </section>
            )}

          {/* MANUAL SEARCH FALLBACK */}
          {(phase === "ready" || phase === "empty" || phase === "error") && (
            <section className="rounded-[24px] bg-[#121216] p-4 space-y-3">
              <label
                htmlFor="cima-share-manual-search"
                className="text-[12px] font-semibold text-[#F5F5F7] block"
              >
                {result?.status === "matched"
                  ? "Not the right movie? Search manually"
                  : "Search movie or TV series"}
              </label>
              <form onSubmit={handleManualSearchSubmit} className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <Search className="w-4 h-4 text-[#A1A1AA] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="cima-share-manual-search"
                    type="text"
                    value={manualQuery}
                    onChange={(e) => setManualQuery(e.target.value)}
                    placeholder="Title, year, or language..."
                    className="w-full min-h-[42px] pl-10 pr-3 rounded-full bg-[#1B1B21] text-[13px] text-[#F5F5F7] placeholder:text-[#6E6E78] focus:outline-none focus:ring-2 focus:ring-[#E0A958]/40"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSearchingManual || !manualQuery.trim()}
                  className="min-h-[42px] px-4 rounded-full bg-[#F5F5F7] text-[#08080A] text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
                >
                  {isSearchingManual ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>Find</span>
                  )}
                </button>
              </form>
            </section>
          )}

          {/* REAL PROCESSING PIPELINE AUDIT (COLLAPSIBLE) */}
          {phase === "ready" && result && result.steps.length > 0 && (
            <section className="rounded-[22px] bg-[#121216] px-4 py-3">
              <button
                type="button"
                onClick={() => setStepsExpanded((v) => !v)}
                aria-expanded={stepsExpanded}
                className="w-full flex items-center justify-between text-[12px] font-medium text-[#A1A1AA] hover:text-[#F5F5F7] cursor-pointer"
              >
                <span>Recognition details ({result.steps.length} steps)</span>
                {stepsExpanded ? (
                  <ChevronUp className="w-4 h-4" />
                ) : (
                  <ChevronDown className="w-4 h-4" />
                )}
              </button>
              {stepsExpanded && (
                <ol className="mt-3 space-y-2 text-[11.5px]">
                  {result.steps.map((s) => (
                    <li key={s.id} className="flex items-start justify-between gap-3">
                      <span className="flex items-center gap-2 text-[#F5F5F7]/90">
                        <span
                          className={cn(
                            "w-1.5 h-1.5 rounded-full shrink-0",
                            s.status === "done"
                              ? "bg-[#E0A958]"
                              : s.status === "warning"
                                ? "bg-amber-400"
                                : "bg-[#6E6E78]"
                          )}
                        />
                        <span>{s.label}</span>
                      </span>
                      {s.detail && (
                        <span className="text-[#A1A1AA] text-right shrink-0 max-w-[46%] truncate">
                          {s.detail}
                        </span>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          )}

          {/* AUTO-SAVE PREFERENCE TOGGLE */}
          <section className="mt-auto rounded-[22px] bg-[#121216] px-4 py-3.5 flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold text-[#F5F5F7]">
                Auto-save recognized movies
              </p>
              <p className="text-[11px] text-[#A1A1AA] mt-0.5">
                High-confidence matches save directly. Uncertain matches always ask.
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autoSaveEnabled}
              aria-label="Auto-save recognized movies"
              onClick={handleToggleAutoSave}
              className={cn(
                "min-w-[46px] min-h-[26px] p-1 rounded-full transition-colors relative cursor-pointer shrink-0 inline-flex items-center",
                autoSaveEnabled ? "bg-[#E0A958]" : "bg-[#24242C]"
              )}
            >
              <span
                className={cn(
                  "block w-4 h-4 rounded-full transition-transform duration-200",
                  autoSaveEnabled
                    ? "translate-x-[18px] bg-[#08080A]"
                    : "translate-x-0 bg-[#F5F5F7]"
                )}
              />
            </button>
          </section>

          {/* Footer links */}
          <div className="flex items-center justify-center gap-4 text-[12px] text-[#A1A1AA] pt-1">
            <Link href="/dashboard" className="hover:text-[#F5F5F7] transition-colors">
              Home
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/library?tab=watchlist" className="hover:text-[#F5F5F7] transition-colors">
              Library
            </Link>
            <span aria-hidden="true">·</span>
            <Link href="/settings?tab=preferences" className="hover:text-[#F5F5F7] transition-colors">
              Preferences
            </Link>
          </div>
      </main>

      {/* Live Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(1.5rem+env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-[#1B1B21]/95 backdrop-blur-md text-[12px] font-medium text-[#F5F5F7] shadow-xl whitespace-nowrap max-w-[90vw] truncate"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
