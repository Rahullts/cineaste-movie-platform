"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bell,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Download,
  Play,
  Search,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { cn } from "@/lib/utils";
import { AdmissionPassModal } from "./admission-pass-modal";
import { MonogramCrest } from "@/components/ui/profile-crest";
import { BorderlessSearchVeil } from "@/components/layout/header-search-veil";
import { LiquidGlassProfileDock } from "@/components/layout/header-profile-dock";
import {
  PROFILE_AURAS,
  loadStoredAura,
  saveStoredAura,
  type ProfileAura,
} from "@/components/layout/header-glass-shared";
import type { LandingCatalogBundle } from "@/lib/landing-catalog";
import {
  BRAIN_KEYS,
  FINISHES,
  GALLERY_KEYS,
  GALLERY_MODE_TABS,
  HERO_KEYS,
  MEMBERSHIP_PLANS,
  PASS_PREFS_KEY,
  REALM_TABS,
  RITUAL_STEPS,
  SWATCH_KEYS,
  buildInitialCatalog,
  fallbackPlateSvg,
  fetchVerifiedImdbBatch,
  getFilmImageUrl,
  getFilmKey,
  loadLandingCache,
  saveLandingCache,
  toLibraryMovie,
  type FinishId,
  type FlagshipFilm,
  type GalleryMode,
  type MembershipPlan,
  type RealmId,
} from "./flagship-data";
import {
  DossierModal,
  VaultDrawer,
} from "./flagship-overlays";
import "./flagship-landing.css";

interface LandingPageProps {
  initialCatalog?: LandingCatalogBundle;
}

const NAV_SECTIONS = [
  { id: "act-premiere", label: "Premiere" },
  { id: "act-brain", label: "Second Brain" },
  { id: "act-slates", label: "Realms" },
  { id: "act-gallery", label: "Gallery" },
  { id: "act-pass", label: "Founding Pass" },
];

const DEFAULT_VAULT_KEYS = [
  "movie:693134",
  "movie:410331",
  "tv:95396",
  "movie:496243",
];

function drawCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  w: number,
  h: number
) {
  const ir = img.width / img.height;
  const br = w / h;
  let dw = w;
  let dh = h;
  let dx = x;
  let dy = y;
  if (ir > br) {
    dw = h * ir;
    dx = x - (dw - w) / 2;
  } else {
    dh = w / ir;
    dy = y - (dh - h) / 2;
  }
  ctx.drawImage(img, dx, dy, dw, dh);
}

function drawRoundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

async function loadImageViaProxy(url: string): Promise<HTMLImageElement | null> {
  if (!url) return null;
  if (url.startsWith("data:")) {
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = url;
    });
  }
  const proxyUrl = `/api/image?url=${encodeURIComponent(url)}`;
  try {
    const res = await fetch(proxyUrl);
    if (!res.ok) throw new Error("proxy fetch failed");
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    return await new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(objUrl);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(objUrl);
        resolve(null);
      };
      img.src = objUrl;
    });
  } catch {
    return null;
  }
}

export function LandingPage({ initialCatalog }: LandingPageProps) {
  const router = useRouter();
  const { user, isAuthenticated, isLoaded } = useUser();
  const library = useLibrary();

  // Online / offline detection
  const [isOnline, setIsOnline] = React.useState(true);
  React.useEffect(() => {
    setIsOnline(typeof navigator === "undefined" ? true : navigator.onLine);
    const goOnline = () => setIsOnline(true);
    const goOffline = () => setIsOnline(false);
    window.addEventListener("online", goOnline);
    window.addEventListener("offline", goOffline);
    return () => {
      window.removeEventListener("online", goOnline);
      window.removeEventListener("offline", goOffline);
    };
  }, []);

  // Redirect authenticated users straight to Dashboard
  React.useEffect(() => {
    if (isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isAuthenticated, router]);

  // Curated 30-title verified catalog + SSR + localStorage cache + live IMDb hydration
  const [catalog, setCatalog] = React.useState<FlagshipFilm[]>(() =>
    buildInitialCatalog(initialCatalog)
  );
  const extraFilmsRef = React.useRef<Map<string, FlagshipFilm>>(new Map());

  const filmMap = React.useMemo(() => {
    const map = new Map<string, FlagshipFilm>();
    extraFilmsRef.current.forEach((v, k) => map.set(k, v));
    for (const m of catalog) map.set(getFilmKey(m), m);
    return map;
  }, [catalog]);

  const registerFilm = React.useCallback((film: FlagshipFilm) => {
    extraFilmsRef.current.set(getFilmKey(film), film);
  }, []);

  const filmByKey = React.useCallback(
    (key: string): FlagshipFilm => filmMap.get(key) || catalog[0],
    [filmMap, catalog]
  );

  // Hydrate cached & live verified IMDb ratings (zero fake TMDB vote_average)
  React.useEffect(() => {
    const cached = loadLandingCache();
    if (Object.keys(cached).length > 0) {
      setCatalog((prev) =>
        prev.map((m) => {
          const hit = cached[getFilmKey(m)];
          if (!hit) return m;
          return {
            ...m,
            poster_path: m.poster_path || hit.poster_path,
            backdrop_path: m.backdrop_path || hit.backdrop_path,
            overview: hit.overview || m.overview,
            imdb_rating:
              typeof hit.imdb_rating === "number" ? hit.imdb_rating : m.imdb_rating,
          };
        })
      );
    }
  }, []);

  React.useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;
    const loadImdb = async () => {
      const ratings = await fetchVerifiedImdbBatch(catalog);
      if (cancelled || !ratings || Object.keys(ratings).length === 0) return;
      setCatalog((prev) => {
        const next = prev.map((m) => {
          const hit = ratings[getFilmKey(m)];
          if (!hit) return m;
          return {
            ...m,
            imdb_rating:
              typeof hit.imdb_rating === "number" ? hit.imdb_rating : m.imdb_rating,
          };
        });
        saveLandingCache(next);
        return next;
      });
    };
    void loadImdb();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOnline]);

  // Derived film lists
  const heroFilms = React.useMemo(
    () => HERO_KEYS.map((k) => filmByKey(k)),
    [filmByKey]
  );
  const brainFilms = React.useMemo(
    () => BRAIN_KEYS.map((k) => filmByKey(k)),
    [filmByKey]
  );
  const galleryFilms = React.useMemo(
    () => GALLERY_KEYS.map((k) => filmByKey(k)),
    [filmByKey]
  );
  const swatchFilms = React.useMemo(
    () => SWATCH_KEYS.map((k) => filmByKey(k)),
    [filmByKey]
  );

  // Local guest watchlist seeded with 4 curated films (zero PII, synced on auth)
  const [guestVaultKeys, setGuestVaultKeys] = React.useState<string[]>(DEFAULT_VAULT_KEYS);
  const vaultKeysSet = React.useMemo(() => new Set(guestVaultKeys), [guestVaultKeys]);

  // UI state
  const [activeNav, setActiveNav] = React.useState("act-premiere");
  const [scrollPct, setScrollPct] = React.useState(0);
  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Overlays — Search & Profile reuse the exact Dashboard popovers
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [vaultOpen, setVaultOpen] = React.useState(false);
  const [profileOpen, setProfileOpen] = React.useState(false);
  const [profilePulse, setProfilePulse] = React.useState(false);
  const [aura, setAura] = React.useState<ProfileAura>(PROFILE_AURAS[0]);
  const [avatarError, setAvatarError] = React.useState(false);
  const [dossierFilm, setDossierFilm] = React.useState<FlagshipFilm | null>(null);
  const [dossierAutoPlay, setDossierAutoPlay] = React.useState(false);
  const [authOpen, setAuthOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");

  React.useEffect(() => {
    setAura(loadStoredAura());
  }, []);

  React.useEffect(() => {
    setAvatarError(false);
  }, [user.avatar_url]);

  const handleChangeAura = React.useCallback(
    (next: ProfileAura) => {
      setAura(next);
      saveStoredAura(next);
      showToast(`${next.label} aura`);
    },
    [showToast]
  );

  const showAvatarImg = Boolean(isAuthenticated && user.avatar_url && !avatarError);

  const dashboardIconButtonClass = (active: boolean) =>
    cn(
      "relative inline-flex items-center justify-center w-9 h-9 rounded-full border-0 outline-none ring-0 transition-all duration-150 cursor-pointer shrink-0 focus-visible:ring-2 focus-visible:ring-white/50 drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)]",
      active
        ? "bg-white text-[#07090E]"
        : "text-slate-200/90 hover:bg-white/[0.1] hover:text-white"
    );

  const toggleVaultFilm = React.useCallback(
    (film: FlagshipFilm) => {
      const key = getFilmKey(film);
      const exists = guestVaultKeys.includes(key);
      setGuestVaultKeys((prev) => {
        if (prev.includes(key)) {
          showToast(`Removed "${film.title}" from Watchlist`);
          return prev.filter((k) => k !== key);
        }
        showToast(`Added "${film.title}" to Watchlist`);
        return [key, ...prev];
      });
      if (isAuthenticated) {
        if (exists) {
          void library.removeFromWatchlist(film.id, film.media_type);
        } else {
          void library.addToWatchlist(toLibraryMovie(film));
        }
      }
    },
    [guestVaultKeys, isAuthenticated, library, showToast]
  );

  const openDossier = React.useCallback((film: FlagshipFilm, autoPlay = false) => {
    setDossierFilm(film);
    setDossierAutoPlay(autoPlay);
  }, []);

  // Ambient Light Canvas
  const ambientCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const tintTargetRef = React.useRef<[number, number, number]>([229, 72, 77]);
  const tintCurRef = React.useRef<[number, number, number]>([229, 72, 77]);

  React.useEffect(() => {
    const canvas = ambientCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    let raf = 0;
    const loop = (t: number) => {
      for (let i = 0; i < 3; i += 1) {
        tintCurRef.current[i] += (tintTargetRef.current[i] - tintCurRef.current[i]) * 0.025;
      }
      const [r, g, b] = tintCurRef.current.map((v) => Math.round(v));
      ctx.clearRect(0, 0, w, h);

      const gx = w * (0.72 + Math.sin(t * 0.0002) * 0.06);
      const gy = h * 0.2;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.56);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.11)`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.025)`);
      grad.addColorStop(1, "rgba(5, 6, 8, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // =========================================================================
  // ACT I — 3D Floating Depth Showcase
  // =========================================================================
  const [heroIdx, setHeroIdx] = React.useState(0);
  const [heroProgress, setHeroProgress] = React.useState(0);
  const heroStageRef = React.useRef<HTMLDivElement | null>(null);
  const heroCardRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const heroHaloRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const heroSheenRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const heroScrollWrapRef = React.useRef<HTMLDivElement | null>(null);

  const heroTargetPosRef = React.useRef(0);
  const heroCurPosRef = React.useRef(0);
  const heroPausedRef = React.useRef(false);
  const heroDraggingRef = React.useRef(false);
  const heroDragStartXRef = React.useRef(0);
  const heroDragStartTargetRef = React.useRef(0);
  const heroTimerRef = React.useRef(0);
  const heroMouseRef = React.useRef({ x: 0, y: 0 });
  const heroIdxRef = React.useRef(0);

  const activeHero = heroFilms[heroIdx] || heroFilms[0];

  React.useEffect(() => {
    heroIdxRef.current = heroIdx;
    if (activeHero?.tint) tintTargetRef.current = activeHero.tint;
  }, [heroIdx, activeHero]);

  const setNormalizedHeroIdx = React.useCallback(
    (rawIdx: number) => {
      const n = heroFilms.length;
      const norm = ((Math.round(rawIdx) % n) + n) % n;
      setHeroIdx(norm);
    },
    [heroFilms.length]
  );

  React.useEffect(() => {
    const stage = heroStageRef.current;
    if (!stage) return;

    let raf = 0;
    let lastTime = performance.now();
    let lastPct = -1;

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      if (!heroPausedRef.current && !heroDraggingRef.current) {
        heroTimerRef.current += dt;
        const pct = Math.min(100, (heroTimerRef.current / 6500) * 100);
        if (Math.abs(pct - lastPct) >= 1.2 || pct === 100) {
          lastPct = pct;
          setHeroProgress(pct);
        }
        if (heroTimerRef.current >= 6500) {
          heroTimerRef.current = 0;
          heroTargetPosRef.current += 1;
          setNormalizedHeroIdx(heroTargetPosRef.current);
        }
      }

      heroCurPosRef.current += (heroTargetPosRef.current - heroCurPosRef.current) * 0.1;
      const scrollZ = Math.min(90, window.scrollY * 0.14);
      const n = heroFilms.length;
      const stageW = stage.clientWidth || 620;
      const spread =
        window.innerWidth < 640 ? 115 : Math.min(168, Math.max(116, stageW * 0.24));

      for (let idx = 0; idx < n; idx += 1) {
        const el = heroCardRefs.current[idx];
        const halo = heroHaloRefs.current[idx];
        const sheen = heroSheenRefs.current[idx];
        if (!el) continue;

        let diff = idx - heroCurPosRef.current;
        while (diff > n / 2) diff -= n;
        while (diff < -n / 2) diff += n;
        const absD = Math.abs(diff);
        const isCenter = absD < 0.42;

        const tx = diff * spread;
        const ty = Math.pow(absD, 1.45) * 12;
        const tz = (isCenter ? 140 - absD * 140 : -70 - absD * 90) - scrollZ;
        const ry = isCenter
          ? heroMouseRef.current.x * 12 - diff * 18
          : -Math.sign(diff) * Math.min(52, 26 + absD * 12);
        const rx = isCenter ? -heroMouseRef.current.y * 8 : 4;
        const sc = isCenter ? 1.04 - absD * 0.08 : Math.max(0.68, 0.9 - absD * 0.11);
        const op = Math.max(0, 1 - absD * 0.34);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        el.style.zIndex = String(Math.round(60 - absD * 12));
        el.style.opacity = op.toFixed(2);
        el.style.filter = isCenter
          ? "none"
          : `brightness(${Math.max(0.45, 0.8 - absD * 0.14).toFixed(2)})`;
        if (halo) halo.style.opacity = isCenter ? "0.58" : "0";
        if (sheen) {
          sheen.style.opacity = isCenter ? "1" : "0";
          if (isCenter) {
            const sx = Math.round((heroMouseRef.current.x * 0.5 + 0.5) * 100);
            const sy = Math.round((heroMouseRef.current.y * 0.5 + 0.5) * 100);
            sheen.style.background = `radial-gradient(circle 220px at ${sx}% ${sy}%, rgba(255,255,255,0.22), transparent 70%)`;
          }
        }
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [heroFilms.length, setNormalizedHeroIdx]);

  // =========================================================================
  // ACT II — Watchlist Second Brain
  // =========================================================================
  const [brainStep, setBrainStep] = React.useState(0);
  const [brainFilmKey, setBrainFilmKey] = React.useState(BRAIN_KEYS[0]);
  const [brainAlertMode, setBrainAlertMode] = React.useState<"ott" | "friday">("ott");
  const [brainAlerts, setBrainAlerts] = React.useState<Record<string, boolean>>({
    "movie:693134": true,
    "movie:335984": true,
    "movie:157336": true,
    "movie:410331": true,
    "tv:95396": true,
  });
  const activeBrainFilm = filmByKey(brainFilmKey);
  const brainAlertOn = Boolean(brainAlerts[brainFilmKey]);
  const brainInVault = vaultKeysSet.has(brainFilmKey);

  const brainBanner =
    brainStep === 2
      ? `Permanent memory · ${activeBrainFilm.title} stays logged in your private vault.`
      : !brainAlertOn
        ? `Tap "Notify Me" to schedule a watch alert for ${activeBrainFilm.title}.`
        : brainAlertMode === "ott"
          ? `Alert armed · Notify on OTT release for ${activeBrainFilm.title}`
          : `Alert armed · Reminder set for Friday 9 PM (${activeBrainFilm.title})`;

  // =========================================================================
  // ACT III — Kinetic Expanding Widescreen Slates
  // =========================================================================
  const [activeRealm, setActiveRealm] = React.useState<RealmId>("blockbusters");
  const [expandedSlateIdx, setExpandedSlateIdx] = React.useState(0);
  const realmTabsRef = React.useRef<HTMLDivElement | null>(null);
  const [realmIndicator, setRealmIndicator] = React.useState({ left: 0, width: 88 });

  const realmFilms = React.useMemo(
    () => catalog.filter((m) => m.realm === activeRealm).slice(0, 6),
    [catalog, activeRealm]
  );

  React.useEffect(() => {
    const wrap = realmTabsRef.current;
    if (!wrap) return;
    const activeBtn = wrap.querySelector<HTMLButtonElement>(".fl-underline-tab-btn.active");
    if (activeBtn) {
      setRealmIndicator({ left: activeBtn.offsetLeft, width: activeBtn.offsetWidth });
    }
  }, [activeRealm]);

  // =========================================================================
  // ACT IV — 3D Spatial Gallery + 5-Step Screening Ritual
  // =========================================================================
  const [galleryMode, setGalleryMode] = React.useState<GalleryMode>("carousel");
  const [galleryHudIdx, setGalleryHudIdx] = React.useState(0);
  const [ritualIdx, setRitualIdx] = React.useState(0);
  const galleryModeTabsRef = React.useRef<HTMLDivElement | null>(null);
  const [galleryIndicator, setGalleryIndicator] = React.useState({ left: 0, width: 86 });
  const galleryViewportRef = React.useRef<HTMLDivElement | null>(null);
  const gallerySlabRefs = React.useRef<(HTMLDivElement | null)[]>([]);
  const galleryTargetRef = React.useRef(0);
  const galleryCurRef = React.useRef(0);
  const galleryModeRef = React.useRef<GalleryMode>("carousel");
  const galDraggingRef = React.useRef(false);
  const galStartXRef = React.useRef(0);
  const galStartTargetRef = React.useRef(0);

  React.useEffect(() => {
    galleryModeRef.current = galleryMode;
    const wrap = galleryModeTabsRef.current;
    if (!wrap) return;
    const activeBtn = wrap.querySelector<HTMLButtonElement>(".fl-underline-tab-btn.active");
    if (activeBtn) {
      setGalleryIndicator({ left: activeBtn.offsetLeft, width: activeBtn.offsetWidth });
    }
  }, [galleryMode]);

  React.useEffect(() => {
    const viewport = galleryViewportRef.current;
    if (!viewport) return;

    let raf = 0;
    const tick = (time: number) => {
      galleryCurRef.current += (galleryTargetRef.current - galleryCurRef.current) * 0.09;
      const n = galleryFilms.length;
      const vw = viewport.clientWidth || 1000;
      const radius = Math.min(430, Math.max(240, vw * 0.36));
      const mode = galleryModeRef.current;

      for (let idx = 0; idx < n; idx += 1) {
        const el = gallerySlabRefs.current[idx];
        if (!el) continue;

        let diff = idx - galleryCurRef.current;
        while (diff > n / 2) diff -= n;
        while (diff < -n / 2) diff += n;
        const absD = Math.abs(diff);

        if (mode === "carousel") {
          const angle = (diff / n) * Math.PI * 2;
          const x = Math.sin(angle) * radius;
          const z = Math.cos(angle) * radius - radius + 60;
          const ry = (-angle * 180) / Math.PI;
          const sc = Math.max(0.65, 1 - absD * 0.08);
          const op = Math.max(0.18, 1 - absD * 0.22);
          el.style.transform = `translate3d(${x.toFixed(1)}px, -16px, ${z.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
          el.style.opacity = op.toFixed(2);
          el.style.zIndex = String(Math.round(500 + z));
          el.style.filter =
            absD < 0.6 ? "none" : `blur(${Math.min(2.6, (absD - 0.6) * 0.8).toFixed(1)}px)`;
        } else if (mode === "corridor") {
          const side = diff === 0 ? 0 : Math.sign(diff);
          const x = diff * Math.min(185, vw * 0.16);
          const z = -absD * 170 + 80;
          const ry = -side * 34;
          const op = Math.max(0, 1 - absD * 0.28);
          el.style.transform = `translate3d(${x.toFixed(1)}px, -14px, ${z.toFixed(1)}px) rotateY(${ry}deg) scale(${Math.max(0.7, 1.05 - absD * 0.08).toFixed(3)})`;
          el.style.opacity = op.toFixed(2);
          el.style.zIndex = String(Math.round(500 - absD * 30));
          el.style.filter =
            absD < 0.5 ? "none" : `blur(${Math.min(3, absD * 0.7).toFixed(1)}px)`;
        } else {
          const col = (idx % 4) - 1.5;
          const row = Math.floor(idx / 4) - 1;
          const floatY = Math.sin(time * 0.0016 + idx * 0.9) * 8;
          const x = col * Math.min(205, vw * 0.19);
          const y = row * 120 + floatY - 12;
          const z = absD < 0.55 ? 85 : -45;
          el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, ${z}px) scale(${absD < 0.55 ? 1.04 : 0.86})`;
          el.style.opacity = absD < 0.55 ? "1" : "0.72";
          el.style.zIndex = absD < 0.55 ? "80" : String(20 + idx);
          el.style.filter = "none";
        }
      }

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [galleryFilms.length]);

  const setGalNorm = React.useCallback(
    (raw: number) => {
      const n = galleryFilms.length;
      setGalleryHudIdx(((Math.round(raw) % n) + n) % n);
    },
    [galleryFilms.length]
  );

  const activeGalFilm = galleryFilms[galleryHudIdx] || galleryFilms[0];
  const activeRitual = RITUAL_STEPS[ritualIdx] || RITUAL_STEPS[0];
  const activeRitualFilm = filmByKey(activeRitual.filmKey);

  // =========================================================================
  // ACT V — 3D Founding Pass + 3 Membership Plans (Zero Personal PII Defaults)
  // =========================================================================
  const [passName, setPassName] = React.useState("Collector");
  const [passHandle, setPassHandle] = React.useState("@cineaste");
  const [passFinish, setPassFinish] = React.useState<FinishId>("crimson");
  const [passFilmKey, setPassFilmKey] = React.useState(SWATCH_KEYS[0]);
  const [selectedPlanId, setSelectedPlanId] = React.useState<MembershipPlan["id"]>("pro");
  const passCardRef = React.useRef<HTMLDivElement | null>(null);
  const passGlareRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(PASS_PREFS_KEY);
      if (!raw) return;
      const p = JSON.parse(raw);
      if (p.name) setPassName(String(p.name));
      if (p.handle) setPassHandle(String(p.handle));
      if (p.finish && p.finish in FINISHES) setPassFinish(p.finish);
      if (p.filmKey && SWATCH_KEYS.includes(p.filmKey)) setPassFilmKey(p.filmKey);
      if (p.planId && ["free", "pro", "premium"].includes(p.planId)) {
        setSelectedPlanId(p.planId);
      }
    } catch {}
  }, []);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        PASS_PREFS_KEY,
        JSON.stringify({
          name: passName,
          handle: passHandle,
          finish: passFinish,
          filmKey: passFilmKey,
          planId: selectedPlanId,
        })
      );
    } catch {}
  }, [passName, passHandle, passFinish, passFilmKey, selectedPlanId]);

  const activePassFilm = filmByKey(passFilmKey);
  const activeFinish = FINISHES[passFinish];
  const activePlan =
    MEMBERSHIP_PLANS.find((p) => p.id === selectedPlanId) || MEMBERSHIP_PLANS[1];

  const handleDownloadPass = async () => {
    showToast("Rendering your Founding Pass PNG...");
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 740;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const bgUrl = getFilmImageUrl(activePassFilm, "backdrop", isOnline);
    const posterUrl = getFilmImageUrl(activePassFilm, "poster", isOnline, false);
    const [bgImg, posterImg] = await Promise.all([
      loadImageViaProxy(bgUrl),
      loadImageViaProxy(posterUrl),
    ]);

    const baseGrad = ctx.createLinearGradient(0, 0, 1200, 740);
    baseGrad.addColorStop(0, activeFinish.c1);
    baseGrad.addColorStop(0.55, "#07090E");
    baseGrad.addColorStop(1, activeFinish.c2);
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, 1200, 740);

    if (bgImg) {
      ctx.save();
      ctx.globalAlpha = 0.88;
      drawCover(ctx, bgImg, 0, 0, 1200, 740);
      ctx.restore();
    }

    const overlay = ctx.createLinearGradient(0, 0, 1200, 220);
    overlay.addColorStop(0, "rgba(6, 7, 10, 0.92)");
    overlay.addColorStop(0.52, "rgba(10, 12, 18, 0.58)");
    overlay.addColorStop(1, "rgba(10, 12, 18, 0.16)");
    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, 1200, 740);

    const px = 768;
    const py = 105;
    const pw = 352;
    const ph = 528;
    ctx.save();
    ctx.shadowColor = "rgba(0, 0, 0, 0.88)";
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 22;
    drawRoundRect(ctx, px, py, pw, ph, 20);
    ctx.fillStyle = "#141926";
    ctx.fill();
    ctx.restore();

    ctx.save();
    drawRoundRect(ctx, px, py, pw, ph, 20);
    ctx.clip();
    if (posterImg) {
      drawCover(ctx, posterImg, px, py, pw, ph);
    } else {
      const pGrad = ctx.createLinearGradient(px, py, px + pw, py + ph);
      pGrad.addColorStop(0, activePassFilm.palette[1]);
      pGrad.addColorStop(1, activePassFilm.palette[0]);
      ctx.fillStyle = pGrad;
      ctx.fillRect(px, py, pw, ph);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '700 30px "Outfit", sans-serif';
      ctx.fillText(activePassFilm.title, px + 24, py + ph - 36);
    }
    ctx.restore();

    ctx.fillStyle = activeFinish.accent;
    ctx.font = '800 22px "Outfit", sans-serif';
    ctx.fillText(activePlan.passTitle, 74, 114);

    ctx.fillStyle = "rgba(245,245,247,0.74)";
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText(
      `FOUNDING PASS · ${activePlan.name.toUpperCase()} (${activePlan.price})`,
      74,
      148
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 74px "Outfit", sans-serif';
    ctx.fillText(passName || "Collector", 74, 378);

    ctx.fillStyle = "#D5D9E2";
    ctx.font = '500 26px "JetBrains Mono", monospace';
    ctx.fillText(
      passHandle.startsWith("@") ? passHandle : `@${passHandle || "cineaste"}`,
      74,
      428
    );

    ctx.fillStyle = "rgba(245,245,247,0.6)";
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText(
      activePassFilm.media_type === "tv" ? "FEATURED SERIES" : "FEATURED FILM",
      74,
      594
    );
    ctx.fillStyle = "#FFFFFF";
    ctx.font = '700 26px "Outfit", sans-serif';
    ctx.fillText(`${activePassFilm.title} (${activePassFilm.year})`, 74, 632);

    ctx.fillStyle = "rgba(245,245,247,0.6)";
    ctx.font = '500 15px "JetBrains Mono", monospace';
    ctx.fillText("WATCHLIST", 460, 594);
    ctx.fillStyle = activeFinish.accent;
    ctx.font = '700 26px "JetBrains Mono", monospace';
    ctx.fillText(`${guestVaultKeys.length} Titles`, 460, 632);

    try {
      const a = document.createElement("a");
      a.href = c.toDataURL("image/png");
      a.download = `cineaste-pass-${(passName || "member").toLowerCase().replace(/\s+/g, "-")}.png`;
      a.click();
      showToast("Downloaded Founding Pass PNG");
    } catch {
      showToast("Could not export pass PNG");
    }
  };

  // =========================================================================
  // Scroll reveals, scroll progress filament, parallax & keyboard shortcuts
  // =========================================================================
  React.useEffect(() => {
    const revealEls = document.querySelectorAll(".fl-reveal, .fl-reveal-scale");
    const revealCheck = () => {
      const vh = window.innerHeight || 800;
      revealEls.forEach((el) => {
        if (el.classList.contains("in-view")) return;
        const r = el.getBoundingClientRect();
        if (r.top < vh * 0.94 && r.bottom > 0) el.classList.add("in-view");
      });
    };

    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add("in-view");
        });
      },
      { threshold: 0.04, rootMargin: "0px 0px -12px 0px" }
    );
    revealEls.forEach((el) => io.observe(el));
    requestAnimationFrame(revealCheck);

    let lastY = window.scrollY;
    const onScroll = () => {
      const sy = window.scrollY;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      setScrollPct(max > 0 ? Math.min(100, (sy / max) * 100) : 0);
      revealCheck();

      if (heroScrollWrapRef.current && sy < window.innerHeight) {
        const p = Math.min(1, sy / window.innerHeight);
        heroScrollWrapRef.current.style.transform = `translate3d(0, ${(p * 20).toFixed(1)}px, 0)`;
        heroScrollWrapRef.current.style.opacity = String(Math.max(0.32, 1 - p * 0.58).toFixed(3));
      }

      const galEl = document.getElementById("act-gallery");
      if (galEl) {
        const gr = galEl.getBoundingClientRect();
        if (gr.top < window.innerHeight * 0.85 && gr.bottom > window.innerHeight * 0.15) {
          galleryTargetRef.current += (sy - lastY) * 0.0018;
        }
      }
      lastY = sy;

      let cur = NAV_SECTIONS[0].id;
      for (const s of NAV_SECTIONS) {
        const el = document.getElementById(s.id);
        if (el && sy >= el.offsetTop - 220) cur = s.id;
      }
      setActiveNav(cur);
    };

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setVaultOpen(false);
        setProfileOpen(false);
        setDossierFilm(null);
        setAuthOpen(false);
      } else if (
        !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "") &&
        !searchOpen &&
        !profileOpen &&
        !dossierFilm &&
        !authOpen
      ) {
        if (e.key === "ArrowRight") {
          heroTargetPosRef.current += 1;
          heroTimerRef.current = 0;
          setNormalizedHeroIdx(heroTargetPosRef.current);
        } else if (e.key === "ArrowLeft") {
          heroTargetPosRef.current -= 1;
          heroTimerRef.current = 0;
          setNormalizedHeroIdx(heroTargetPosRef.current);
        }
      }
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("keydown", onKey);
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
      document.removeEventListener("keydown", onKey);
    };
  }, [setNormalizedHeroIdx, searchOpen, profileOpen, dossierFilm, authOpen]);

  const vaultFilms = React.useMemo(
    () => guestVaultKeys.map((k) => filmMap.get(k)).filter(Boolean) as FlagshipFilm[],
    [guestVaultKeys, filmMap]
  );

  return (
    <>
    <div className="flagship-root">
      <canvas ref={ambientCanvasRef} className="fl-ambient-canvas" aria-hidden="true" />
      <div className="fl-grain" aria-hidden="true" />
      <div className="fl-scroll-track" aria-hidden="true">
        <div className="fl-scroll-filament" style={{ width: `${scrollPct.toFixed(1)}%` }} />
      </div>

      {/* ================================================================= */}
      {/* FLOATING BORDERLESS HEADER                                        */}
      {/* ================================================================= */}
      <header className="fl-nav">
        <div className="fl-container fl-nav-inner">
          <a href="#act-premiere" className="fl-brand" aria-label="CINÉASTE Home">
            <span className="fl-brand-dot" aria-hidden="true" />
            <span>CINÉASTE</span>
          </a>

          <nav className="fl-nav-links" aria-label="Primary">
            {NAV_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`fl-nav-link ${activeNav === s.id ? "active" : ""}`}
              >
                {s.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1 sm:gap-1.5 shrink-0 pointer-events-auto relative bg-transparent border-0">
            {/* 1. Search Veil — EXACT Dashboard TopNav icon, sizing, hover & popover */}
            <button
              type="button"
              data-testid="topnav-search-btn"
              onClick={() => {
                setVaultOpen(false);
                setProfileOpen(false);
                setSearchOpen((prev) => !prev);
              }}
              aria-label="Search movies and TV series"
              aria-expanded={searchOpen}
              title="Search"
              className={dashboardIconButtonClass(searchOpen)}
            >
              <Search className="w-[17px] h-[17px]" strokeWidth={1.85} aria-hidden="true" />
            </button>

            {/* 2. Watchlist — EXACT Dashboard Bookmark icon, sizing & hover treatment */}
            <button
              type="button"
              data-testid="topnav-watchlist-btn"
              onClick={() => {
                setSearchOpen(false);
                setProfileOpen(false);
                setVaultOpen((prev) => !prev);
              }}
              aria-label="Watchlist"
              aria-expanded={vaultOpen}
              title="Watchlist"
              className={dashboardIconButtonClass(vaultOpen)}
            >
              <Bookmark className="w-[19px] h-[19px]" strokeWidth={1.75} aria-hidden="true" />
            </button>

            {/* 3. Landing Page Profile Trigger — Opens Cineaste Admission Pass when signed out */}
            <button
              type="button"
              data-testid="topnav-profile-btn"
              onClick={() => {
                setSearchOpen(false);
                setVaultOpen(false);
                setProfilePulse(true);
                window.setTimeout(() => setProfilePulse(false), 260);
                if (isAuthenticated) {
                  setProfileOpen((prev) => !prev);
                } else {
                  setAuthMode("signin");
                  setAuthOpen(true);
                }
              }}
              aria-label="Profile"
              aria-expanded={isAuthenticated ? profileOpen : authOpen}
              title={isAuthenticated ? user.display_name : "Profile — Sign in"}
              className={cn(
                "relative inline-flex items-center justify-center w-9 h-9 border-0 outline-none ring-0 shrink-0 cursor-pointer overflow-visible transition-[border-radius,transform,background-color,color,box-shadow] duration-200 ease-out hover:-translate-y-px hover:scale-105 focus-visible:ring-2 focus-visible:ring-emerald-400/50",
                profilePulse ? "scale-90" : "scale-100",
                isAuthenticated ? "rounded-[10px]" : "rounded-full",
                (isAuthenticated ? profileOpen : authOpen)
                  ? "bg-[#F4F2EC] text-[#08080A] shadow-[0_0_0_4px_rgba(52,211,153,0.14),0_12px_28px_-6px_rgba(0,0,0,0.95)]"
                  : "bg-[#1B1B21]/90 backdrop-blur-md text-[#F5F5F7] shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_8px_20px_-6px_rgba(0,0,0,0.88)]",
                showAvatarImg && "p-0 overflow-hidden"
              )}
            >
              {profilePulse && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 rounded-full bg-emerald-400/25 animate-ping"
                />
              )}
              {showAvatarImg ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={user.avatar_url}
                  alt={user.display_name}
                  onError={() => setAvatarError(true)}
                  className={cn(
                    "w-full h-full object-cover border-0",
                    isAuthenticated ? "rounded-[10px]" : "rounded-full"
                  )}
                />
              ) : isAuthenticated ? (
                <MonogramCrest
                  initial={user.display_name || user.email || "C"}
                  size={16}
                />
              ) : (
                <svg
                  width="19"
                  height="19"
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="8.5"
                    r="3.5"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                  <path
                    d="M5.5 19.5C6.8 16.4 9.2 15 12 15C14.8 15 17.2 16.4 18.5 19.5"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* ACT I — REIMAGINED 3D FLOATING DEPTH SHOWCASE                     */}
      {/* ================================================================= */}
      <section id="act-premiere" className="fl-hero">
        <div className="fl-hero-bg-wrap" aria-hidden="true">
          {heroFilms.map((f, idx) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={getFilmKey(f)}
              src={getFilmImageUrl(f, "backdrop", isOnline)}
              alt=""
              loading={idx === 0 ? "eager" : "lazy"}
              onError={(e) => {
                e.currentTarget.src = fallbackPlateSvg(f.title, f.year, "backdrop");
              }}
              className={`fl-hero-bg-img ${idx === heroIdx ? "visible" : ""}`}
            />
          ))}
          <div className="fl-hero-bg-scrim" />
        </div>

        <div className="fl-container">
          <div ref={heroScrollWrapRef} className="fl-hero-grid">
            <div>
              <div className="fl-eyebrow">YOUR SECOND BRAIN FOR CINEMA</div>
              <h1 className="fl-hero-headline">
                Never forget
                <br />
                <span className="accent-line">a great film again.</span>
              </h1>
              <p className="fl-hero-copy">
                Save any movie or series in one tap, get notified when it is time to watch,
                and keep a permanent record of every film that moved you.
              </p>

              <div className="fl-hero-ctas">
                <button
                  type="button"
                  className="fl-btn-primary"
                  onClick={() => {
                    setAuthMode("signup");
                    setAuthOpen(true);
                  }}
                >
                  <span>Start Free</span>
                  <ArrowRight style={{ width: 14, height: 14 }} />
                </button>
                <button
                  type="button"
                  className="fl-btn-float"
                  onClick={() => openDossier(activeHero, true)}
                >
                  <Play style={{ width: 13, height: 13, fill: "currentColor" }} />
                  <span>Trailer</span>
                </button>
                <button
                  type="button"
                  className={`fl-btn-float ${vaultKeysSet.has(getFilmKey(activeHero)) ? "is-saved" : ""}`}
                  onClick={() => toggleVaultFilm(activeHero)}
                >
                  <Bookmark style={{ width: 14, height: 14 }} />
                  <span>
                    {vaultKeysSet.has(getFilmKey(activeHero)) ? "In Watchlist" : "Watchlist"}
                  </span>
                </button>
              </div>

              <div className="fl-hero-micro">
                <span>
                  <strong>1M+</strong> Live Titles
                </span>
                <span>
                  <strong>Instant</strong> Watch Alerts
                </span>
                <span>
                  <strong>Private</strong> Memory Vault
                </span>
              </div>
            </div>

            <div className="fl-hero-stage-col">
              <div
                ref={heroStageRef}
                className="fl-hero-3d-stage"
                aria-label="3D Movie Showcase"
                onPointerDown={(e) => {
                  heroDraggingRef.current = true;
                  heroDragStartXRef.current = e.clientX;
                  heroDragStartTargetRef.current = heroTargetPosRef.current;
                  heroPausedRef.current = true;
                }}
                onPointerMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  heroMouseRef.current = {
                    x: ((e.clientX - r.left) / r.width - 0.5) * 2,
                    y: ((e.clientY - r.top) / r.height - 0.5) * 2,
                  };
                  if (!heroDraggingRef.current) return;
                  heroTargetPosRef.current =
                    heroDragStartTargetRef.current -
                    (e.clientX - heroDragStartXRef.current) / 180;
                  const snapped = Math.round(heroTargetPosRef.current);
                  if (snapped !== heroIdxRef.current) setNormalizedHeroIdx(snapped);
                }}
                onPointerUp={() => {
                  if (!heroDraggingRef.current) return;
                  heroDraggingRef.current = false;
                  heroTargetPosRef.current = Math.round(heroTargetPosRef.current);
                  setNormalizedHeroIdx(heroTargetPosRef.current);
                  heroPausedRef.current = false;
                  heroTimerRef.current = 0;
                }}
                onPointerLeave={() => {
                  heroDraggingRef.current = false;
                  heroPausedRef.current = false;
                  heroMouseRef.current = { x: 0, y: 0 };
                }}
                onMouseEnter={() => {
                  heroPausedRef.current = true;
                }}
              >
                {heroFilms.map((f, idx) => (
                  <div
                    key={getFilmKey(f)}
                    ref={(el) => {
                      heroCardRefs.current[idx] = el;
                    }}
                    className="fl-hero-3d-card"
                    onClick={() => {
                      if (idx === heroIdxRef.current) openDossier(f);
                      else {
                        heroTargetPosRef.current = idx;
                        heroTimerRef.current = 0;
                        setNormalizedHeroIdx(idx);
                      }
                    }}
                  >
                    <div
                      ref={(el) => {
                        heroHaloRefs.current[idx] = el;
                      }}
                      className="fl-hero-card-halo"
                      style={{ background: `rgba(${f.tint.join(",")},0.34)` }}
                    />
                    <div
                      className="fl-hero-card-inner"
                      style={{
                        background: `linear-gradient(155deg, ${f.palette[1]}, ${f.palette[0]})`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(f, "poster", isOnline, false)}
                        alt={f.title}
                        loading={idx < 3 ? "eager" : "lazy"}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(
                            f.title,
                            f.year,
                            "poster",
                            true
                          );
                        }}
                      />
                      <div
                        ref={(el) => {
                          heroSheenRefs.current[idx] = el;
                        }}
                        className="fl-hero-card-sheen"
                      />
                    </div>
                    <div
                      className="fl-hero-card-reflection"
                      style={{
                        background: `linear-gradient(180deg, ${f.palette[1]}, transparent)`,
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="fl-hero-ribbon">
                <div className="fl-hero-ribbon-row">
                  <div style={{ minWidth: 0 }}>
                    <div
                      className="fl-mono"
                      style={{
                        fontSize: 10.5,
                        letterSpacing: "0.12em",
                        color: "var(--fl-crimson)",
                      }}
                    >
                      {activeHero.year} · {activeHero.director.toUpperCase()}
                      {typeof activeHero.imdb_rating === "number" &&
                      activeHero.imdb_rating > 0
                        ? ` · IMDb ${activeHero.imdb_rating.toFixed(1)}/10`
                        : ""}
                    </div>
                    <div
                      className="fl-display"
                      style={{
                        fontSize: 20,
                        fontWeight: 700,
                        marginTop: 2,
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {activeHero.title}
                    </div>
                  </div>

                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="fl-icon-btn"
                      aria-label="Previous Film"
                      onClick={() => {
                        heroTargetPosRef.current -= 1;
                        heroTimerRef.current = 0;
                        setNormalizedHeroIdx(heroTargetPosRef.current);
                      }}
                    >
                      <ChevronLeft style={{ width: 17, height: 17 }} />
                    </button>
                    <button
                      type="button"
                      className="fl-icon-btn"
                      aria-label="Next Film"
                      onClick={() => {
                        heroTargetPosRef.current += 1;
                        heroTimerRef.current = 0;
                        setNormalizedHeroIdx(heroTargetPosRef.current);
                      }}
                    >
                      <ChevronRight style={{ width: 17, height: 17 }} />
                    </button>
                    <button
                      type="button"
                      className="fl-btn-float"
                      style={{ padding: "8px 14px", fontSize: 12 }}
                      onClick={() => openDossier(activeHero)}
                    >
                      Details
                    </button>
                  </div>
                </div>
                <div className="fl-hero-progress-bar">
                  <div
                    className="fl-hero-progress-fill"
                    style={{ width: `${heroProgress.toFixed(1)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ACT II — WATCHLIST SECOND BRAIN                                   */}
      {/* ================================================================= */}
      <section id="act-brain" className="fl-section-pad">
        <div className="fl-container">
          <div className="fl-section-header fl-reveal">
            <div>
              <div className="fl-eyebrow">01 · WATCHLIST SECOND BRAIN</div>
              <h2 className="fl-section-title">
                Save once. <span>We remember and notify you.</span>
              </h2>
            </div>
          </div>

          <div className="fl-brain-grid">
            <div className="fl-brain-steps fl-reveal">
              {[
                {
                  num: "01 · SAVE",
                  title: "Capture in one tap",
                  desc: "Drop any movie or series into your watchlist the moment you discover it.",
                },
                {
                  num: "02 · NOTIFY",
                  title: "Smart watch alerts",
                  desc: "Get nudged automatically when it hits streaming or when Friday movie night starts.",
                },
                {
                  num: "03 · REMEMBER",
                  title: "Permanent cinema vault",
                  desc: "Flip films to watched after the credits roll and keep your history forever.",
                },
              ].map((s, idx) => (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => setBrainStep(idx)}
                  className={`fl-brain-step-btn ${brainStep === idx ? "active" : ""}`}
                >
                  <div className="fl-brain-step-num">{s.num}</div>
                  <h3>{s.title}</h3>
                  <p>{s.desc}</p>
                </button>
              ))}
            </div>

            <div className="fl-brain-stage fl-reveal-scale" style={{ "--d": "80ms" } as React.CSSProperties}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getFilmImageUrl(activeBrainFilm, "backdrop", isOnline)}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = fallbackPlateSvg(
                    activeBrainFilm.title,
                    activeBrainFilm.year,
                    "backdrop"
                  );
                }}
                className="fl-brain-stage-bg"
              />
              <div className="fl-brain-stage-scrim" />

              <div
                style={{
                  position: "relative",
                  zIndex: 2,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                  flexWrap: "wrap",
                }}
              >
                <div className="fl-brain-alert-pill">
                  <span className="fl-brain-alert-dot" aria-hidden="true" />
                  <span>{brainBanner}</span>
                </div>
                <span
                  className="fl-mono"
                  style={{
                    fontSize: 10.5,
                    letterSpacing: "0.14em",
                    color: "var(--fl-ink-soft)",
                  }}
                >
                  {brainInVault ? "IN WATCHLIST" : "READY TO SAVE"}
                </span>
              </div>

              <div className="fl-brain-main">
                <div
                  className="fl-brain-poster"
                  onClick={() => openDossier(activeBrainFilm)}
                  title="Inspect Film Dossier"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(activeBrainFilm, "poster", isOnline, false)}
                    alt={activeBrainFilm.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(
                        activeBrainFilm.title,
                        activeBrainFilm.year,
                        "poster",
                        true
                      );
                    }}
                  />
                </div>

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    className="fl-mono"
                    style={{
                      fontSize: 11,
                      letterSpacing: "0.12em",
                      color: "var(--fl-crimson)",
                    }}
                  >
                    {activeBrainFilm.year} · {activeBrainFilm.director.toUpperCase()}
                    {typeof activeBrainFilm.imdb_rating === "number" &&
                    activeBrainFilm.imdb_rating > 0
                      ? ` · IMDb ${activeBrainFilm.imdb_rating.toFixed(1)}/10`
                      : ""}
                  </div>
                  <h3
                    className="fl-display"
                    style={{
                      fontSize: "clamp(24px, 2.8vw, 34px)",
                      fontWeight: 700,
                      marginTop: 6,
                      lineHeight: 1.08,
                    }}
                  >
                    {activeBrainFilm.title}
                  </h3>
                  <p
                    style={{
                      marginTop: 8,
                      fontSize: 13.5,
                      color: "var(--fl-ink-soft)",
                      lineHeight: 1.6,
                      display: "-webkit-box",
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: "vertical",
                      overflow: "hidden",
                    }}
                  >
                    {activeBrainFilm.overview}
                  </p>

                  <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 10 }}>
                    <button
                      type="button"
                      className="fl-btn-primary"
                      style={{ padding: "10px 18px", fontSize: 12.5 }}
                      onClick={() => {
                        setBrainStep(0);
                        toggleVaultFilm(activeBrainFilm);
                      }}
                    >
                      {brainInVault ? "In Watchlist ✓" : "+ Save to Watchlist"}
                    </button>
                    <button
                      type="button"
                      className={`fl-btn-float ${brainAlertOn ? "is-saved" : ""}`}
                      style={{ padding: "10px 16px", fontSize: 12.5 }}
                      onClick={() => {
                        setBrainStep(1);
                        setBrainAlerts((prev) => {
                          const nextVal = !prev[brainFilmKey];
                          showToast(
                            nextVal
                              ? `Alert armed for "${activeBrainFilm.title}"`
                              : `Alert muted for "${activeBrainFilm.title}"`
                          );
                          return { ...prev, [brainFilmKey]: nextVal };
                        });
                      }}
                    >
                      <Bell style={{ width: 14, height: 14 }} />
                      <span>{brainAlertOn ? "Alert Armed" : "Notify Me"}</span>
                    </button>
                  </div>

                  <div style={{ marginTop: 14, display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {[
                      { id: "ott" as const, label: "On OTT Release" },
                      { id: "friday" as const, label: "Friday 9 PM" },
                    ].map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setBrainStep(1);
                          setBrainAlertMode(t.id);
                          setBrainAlerts((prev) => ({ ...prev, [brainFilmKey]: true }));
                        }}
                        className={`fl-timing-btn ${brainAlertMode === t.id ? "active" : ""}`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="fl-brain-dock">
                {brainFilms.map((item) => {
                  const key = getFilmKey(item);
                  return (
                    <button
                      key={key}
                      type="button"
                      title={item.title}
                      onClick={() => setBrainFilmKey(key)}
                      className={`fl-brain-dock-item ${key === brainFilmKey ? "active" : ""}`}
                    >
                      <div
                        className="fl-brain-dock-thumb"
                        style={{
                          background: `linear-gradient(155deg, ${item.palette[1]}, ${item.palette[0]})`,
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getFilmImageUrl(item, "poster", isOnline, false)}
                          alt={item.title}
                          onError={(e) => {
                            e.currentTarget.src = fallbackPlateSvg(
                              item.title,
                              item.year,
                              "poster",
                              false
                            );
                          }}
                        />
                      </div>
                      <span className="fl-brain-dock-label">{item.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ACT III — KINETIC EXPANDING WIDESCREEN SLATES                     */}
      {/* ================================================================= */}
      <section id="act-slates" className="fl-section-pad">
        <div className="fl-container">
          <div className="fl-section-header fl-reveal">
            <div>
              <div className="fl-eyebrow">02 · FIVE CURATED REALMS</div>
              <h2 className="fl-section-title">
                Widescreen slates <span>across world cinema.</span>
              </h2>
            </div>

            <div
              ref={realmTabsRef}
              className="fl-underline-tabs fl-no-scrollbar"
              role="tablist"
              aria-label="Cinema Realms"
            >
              {REALM_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={activeRealm === t.id}
                  className={`fl-underline-tab-btn ${activeRealm === t.id ? "active" : ""}`}
                  onClick={() => {
                    setActiveRealm(t.id);
                    setExpandedSlateIdx(0);
                  }}
                >
                  {t.label}
                </button>
              ))}
              <div
                className="fl-underline-indicator"
                style={{
                  width: realmIndicator.width,
                  transform: `translateX(${realmIndicator.left}px)`,
                }}
              />
            </div>
          </div>

          <div className="fl-slates-wrap fl-reveal-scale">
            {realmFilms.map((f, idx) => {
              const key = getFilmKey(f);
              const inVault = vaultKeysSet.has(key);
              const expanded = idx === expandedSlateIdx;
              return (
                <article
                  key={key}
                  className={`fl-slate-blade ${expanded ? "expanded" : ""}`}
                  onMouseEnter={() => setExpandedSlateIdx(idx)}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button")) return;
                    setExpandedSlateIdx(idx);
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      inset: 0,
                      background: `linear-gradient(155deg, ${f.palette[1]}, ${f.palette[0]})`,
                    }}
                  />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(f, "backdrop", isOnline)}
                    alt={f.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(f.title, f.year, "backdrop");
                    }}
                    className="fl-slate-img"
                  />
                  <div className="fl-slate-scrim" />

                  <div className="fl-slate-collapsed">
                    <span
                      className="fl-mono"
                      style={{ fontSize: 11, color: "var(--fl-crimson)" }}
                    >
                      0{idx + 1}
                    </span>
                    <span className="fl-vertical-title">{f.title}</span>
                    <span
                      className="fl-mono"
                      style={{ fontSize: 10.5, color: "var(--fl-muted)" }}
                    >
                      {f.year}
                    </span>
                  </div>

                  <div className="fl-slate-expanded">
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <span
                        className="fl-mono"
                        style={{
                          fontSize: 11,
                          letterSpacing: "0.1em",
                          color: "var(--fl-ink)",
                        }}
                      >
                        {f.media_type === "tv" ? "SERIES" : "FILM"} · {f.year}
                        {typeof f.imdb_rating === "number" && f.imdb_rating > 0
                          ? ` · IMDb ${f.imdb_rating.toFixed(1)}`
                          : ""}
                      </span>
                      <span
                        style={{
                          fontSize: 12.5,
                          color: "var(--fl-ink-soft)",
                          fontWeight: 500,
                        }}
                      >
                        {f.director}
                      </span>
                    </div>

                    <div style={{ maxWidth: 460 }}>
                      <div
                        className="fl-mono"
                        style={{
                          fontSize: 11,
                          letterSpacing: "0.08em",
                          textTransform: "uppercase",
                          color: "var(--fl-muted)",
                        }}
                      >
                        {f.genres.join(", ")}
                      </div>
                      <h3
                        className="fl-display"
                        style={{
                          fontSize: "clamp(22px, 2.4vw, 30px)",
                          fontWeight: 700,
                          marginTop: 5,
                          lineHeight: 1.1,
                        }}
                      >
                        {f.title}
                      </h3>
                      <p
                        style={{
                          marginTop: 8,
                          fontSize: 13.5,
                          color: "var(--fl-ink-soft)",
                          lineHeight: 1.58,
                          display: "-webkit-box",
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {f.overview}
                      </p>
                      <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 10 }}>
                        <button
                          type="button"
                          className="fl-btn-primary"
                          style={{ padding: "9px 16px", fontSize: 12 }}
                          onClick={() => openDossier(f)}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          className={`fl-btn-float ${inVault ? "is-saved" : ""}`}
                          style={{ padding: "9px 16px", fontSize: 12 }}
                          onClick={() => toggleVaultFilm(f)}
                        >
                          {inVault ? "In Watchlist" : "+ Watchlist"}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ACT IV — 3D SPATIAL GALLERY + 5-STEP SCREENING RITUAL             */}
      {/* ================================================================= */}
      <section id="act-gallery" className="fl-section-pad">
        <div className="fl-container">
          <div className="fl-section-header fl-reveal">
            <div>
              <div className="fl-eyebrow">03 · SPATIAL BROWSING</div>
              <h2 className="fl-section-title">
                Browse cinema <span>in three dimensions.</span>
              </h2>
            </div>

            <div
              ref={galleryModeTabsRef}
              className="fl-underline-tabs fl-no-scrollbar"
              role="tablist"
              aria-label="3D Layout Mode"
            >
              {GALLERY_MODE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={galleryMode === t.id}
                  className={`fl-underline-tab-btn ${galleryMode === t.id ? "active" : ""}`}
                  onClick={() => setGalleryMode(t.id)}
                >
                  {t.label}
                </button>
              ))}
              <div
                className="fl-underline-indicator"
                style={{
                  width: galleryIndicator.width,
                  transform: `translateX(${galleryIndicator.left}px)`,
                }}
              />
            </div>
          </div>

          <div
            ref={galleryViewportRef}
            className="fl-gallery-viewport fl-reveal-scale"
            onPointerDown={(e) => {
              if ((e.target as HTMLElement)?.closest("button")) return;
              galDraggingRef.current = true;
              galStartXRef.current = e.clientX;
              galStartTargetRef.current = galleryTargetRef.current;
            }}
            onPointerMove={(e) => {
              if (!galDraggingRef.current) return;
              galleryTargetRef.current =
                galStartTargetRef.current - (e.clientX - galStartXRef.current) / 160;
              setGalNorm(galleryTargetRef.current);
            }}
            onPointerUp={() => {
              if (!galDraggingRef.current) return;
              galDraggingRef.current = false;
              galleryTargetRef.current = Math.round(galleryTargetRef.current);
              setGalNorm(galleryTargetRef.current);
            }}
            onPointerLeave={() => {
              galDraggingRef.current = false;
            }}
          >
            <div className="fl-gallery-ghost" aria-hidden="true">
              {activeGalFilm.title}
            </div>
            <div className="fl-gallery-stage">
              {galleryFilms.map((f, idx) => (
                <div
                  key={getFilmKey(f)}
                  ref={(el) => {
                    gallerySlabRefs.current[idx] = el;
                  }}
                  className="fl-gallery-slab"
                  style={{
                    background: `linear-gradient(155deg, ${f.palette[1]}, ${f.palette[0]})`,
                  }}
                  onClick={() => {
                    const n = galleryFilms.length;
                    const curNorm =
                      ((Math.round(galleryTargetRef.current) % n) + n) % n;
                    if (curNorm === idx) openDossier(f);
                    else {
                      let diff = idx - curNorm;
                      if (diff > n / 2) diff -= n;
                      if (diff < -n / 2) diff += n;
                      galleryTargetRef.current =
                        Math.round(galleryTargetRef.current) + diff;
                      setGalNorm(galleryTargetRef.current);
                    }
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(f, "poster", isOnline, false)}
                    alt={f.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(
                        f.title,
                        f.year,
                        "poster",
                        true
                      );
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="fl-gallery-hud">
              <button
                type="button"
                className="fl-icon-btn"
                aria-label="Previous"
                onClick={() => {
                  galleryTargetRef.current = Math.round(galleryTargetRef.current) - 1;
                  setGalNorm(galleryTargetRef.current);
                }}
              >
                <ChevronLeft style={{ width: 17, height: 17 }} />
              </button>
              <div style={{ textAlign: "center", minWidth: 140 }}>
                <div
                  className="fl-display"
                  style={{ fontSize: 15, fontWeight: 700, color: "var(--fl-ink)" }}
                >
                  {activeGalFilm.title}
                </div>
                <div className="fl-mono" style={{ fontSize: 10.5, color: "var(--fl-muted)" }}>
                  {activeGalFilm.year}
                  {typeof activeGalFilm.imdb_rating === "number" &&
                  activeGalFilm.imdb_rating > 0
                    ? ` · IMDb ${activeGalFilm.imdb_rating.toFixed(1)}`
                    : ""}
                </div>
              </div>
              <button
                type="button"
                className="fl-icon-btn"
                aria-label="Next"
                onClick={() => {
                  galleryTargetRef.current = Math.round(galleryTargetRef.current) + 1;
                  setGalNorm(galleryTargetRef.current);
                }}
              >
                <ChevronRight style={{ width: 17, height: 17 }} />
              </button>
              <button
                type="button"
                className="fl-btn-primary"
                style={{ padding: "8px 14px", fontSize: 12 }}
                onClick={() => openDossier(activeGalFilm)}
              >
                Inspect
              </button>
            </div>
          </div>

          {/* 5-Step Screening Ritual */}
          <div className="fl-ritual-wrap fl-reveal">
            <div className="fl-ritual-stage">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getFilmImageUrl(activeRitualFilm, "backdrop", isOnline)}
                alt=""
                onError={(e) => {
                  e.currentTarget.src = fallbackPlateSvg(
                    activeRitualFilm.title,
                    activeRitualFilm.year,
                    "backdrop"
                  );
                }}
                className="fl-ritual-bg"
              />
              <div className="fl-ritual-scrim" />
              <div style={{ position: "relative", zIndex: 2, maxWidth: 540 }}>
                <div className="fl-eyebrow">
                  STEP {activeRitual.num} · {activeRitual.label.toUpperCase()}
                </div>
                <h3
                  className="fl-display"
                  style={{
                    fontSize: "clamp(24px, 2.8vw, 34px)",
                    fontWeight: 700,
                    marginTop: 8,
                    lineHeight: 1.12,
                  }}
                >
                  {activeRitual.title}
                </h3>
                <p
                  style={{
                    marginTop: 10,
                    fontSize: 14.5,
                    color: "var(--fl-ink-soft)",
                    lineHeight: 1.62,
                  }}
                >
                  {activeRitual.desc}
                </p>
                <div style={{ marginTop: 18 }}>
                  <button
                    type="button"
                    className="fl-btn-primary"
                    onClick={() => {
                      if (activeRitual.action === "search") setSearchOpen(true);
                      else if (activeRitual.action === "queue")
                        toggleVaultFilm(activeRitualFilm);
                      else if (activeRitual.action === "brain")
                        document
                          .getElementById("act-brain")
                          ?.scrollIntoView({ behavior: "smooth" });
                      else if (activeRitual.action === "dossier")
                        openDossier(activeRitualFilm);
                      else setVaultOpen(true);
                    }}
                  >
                    {activeRitual.cta}
                  </button>
                </div>
              </div>
            </div>

            <div className="fl-ritual-bar">
              {RITUAL_STEPS.map((s, i) => (
                <button
                  key={s.num}
                  type="button"
                  onMouseEnter={() => setRitualIdx(i)}
                  onClick={() => setRitualIdx(i)}
                  className={`fl-ritual-step ${i === ritualIdx ? "active" : ""}`}
                >
                  <div
                    className="fl-mono"
                    style={{
                      fontSize: 10.5,
                      color: i === ritualIdx ? "var(--fl-crimson)" : "var(--fl-muted)",
                    }}
                  >
                    {s.num}
                  </div>
                  <div
                    className="fl-display"
                    style={{
                      fontSize: 16,
                      fontWeight: 700,
                      color: i === ritualIdx ? "var(--fl-ink)" : "var(--fl-ink-soft)",
                      marginTop: 4,
                    }}
                  >
                    {s.label}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ================================================================= */}
      {/* ACT V — VIVID 3D FOUNDING PASS + 3 MEMBERSHIP PLANS               */}
      {/* ================================================================= */}
      <section id="act-pass" className="fl-section-pad">
        <div className="fl-container">
          <div className="fl-section-header fl-reveal">
            <div>
              <div className="fl-eyebrow">04 · FOUNDING ACCESS</div>
              <h2 className="fl-section-title">
                Claim your <span>Cinéaste Founding Pass.</span>
              </h2>
            </div>
          </div>

          <div className="fl-pass-grid">
            <div className="fl-reveal fl-pass-stage">
              <div
                ref={passCardRef}
                className="fl-pass-card"
                onMouseMove={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  const px = (e.clientX - r.left) / r.width;
                  const py = (e.clientY - r.top) / r.height;
                  e.currentTarget.style.transform = `rotateX(${((0.5 - py) * 14).toFixed(2)}deg) rotateY(${((px - 0.5) * 16).toFixed(2)}deg)`;
                  if (passGlareRef.current) {
                    passGlareRef.current.style.background = `radial-gradient(circle 260px at ${Math.round(px * 100)}% ${Math.round(py * 100)}%, rgba(255,255,255,0.18), transparent 68%)`;
                  }
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.transform = "rotateX(0deg) rotateY(0deg)";
                  if (passGlareRef.current) passGlareRef.current.style.background = "none";
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={getFilmImageUrl(activePassFilm, "backdrop", isOnline)}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.src = fallbackPlateSvg(
                      activePassFilm.title,
                      activePassFilm.year,
                      "backdrop"
                    );
                  }}
                  className="fl-pass-bg"
                />
                <div
                  style={{
                    position: "absolute",
                    inset: 0,
                    zIndex: 1,
                    background: activeFinish.bg,
                    transition: "background 0.45s ease",
                  }}
                />
                <div
                  ref={passGlareRef}
                  style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 4 }}
                />

                <div
                  style={{
                    position: "relative",
                    zIndex: 3,
                    height: "100%",
                    display: "flex",
                    alignItems: "stretch",
                    justifyContent: "space-between",
                    gap: 20,
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      justifyContent: "space-between",
                      minWidth: 0,
                      flex: 1,
                    }}
                  >
                    <div>
                      <div
                        className="fl-display"
                        style={{
                          fontSize: 12,
                          fontWeight: 800,
                          letterSpacing: "0.24em",
                          color: activeFinish.accent,
                        }}
                      >
                        {activePlan.passTitle}
                      </div>
                      <div
                        className="fl-mono"
                        style={{
                          fontSize: 10.5,
                          color: "rgba(245,245,247,0.74)",
                          marginTop: 3,
                        }}
                      >
                        FOUNDING PASS · {activePlan.name.toUpperCase()} ({activePlan.price})
                      </div>
                    </div>

                    <div style={{ margin: "auto 0" }}>
                      <div
                        className="fl-display"
                        style={{
                          fontSize: "clamp(26px, 2.8vw, 34px)",
                          fontWeight: 700,
                          color: "#FFFFFF",
                          textShadow: "0 4px 20px rgba(0,0,0,0.65)",
                          lineHeight: 1.1,
                        }}
                      >
                        {passName || "Collector"}
                      </div>
                      <div
                        className="fl-mono"
                        style={{
                          fontSize: 12.5,
                          color: "rgba(245,245,247,0.86)",
                          marginTop: 4,
                        }}
                      >
                        {passHandle.startsWith("@")
                          ? passHandle
                          : `@${passHandle || "cineaste"}`}
                      </div>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "flex-end",
                        gap: 20,
                        flexWrap: "wrap",
                      }}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div
                          className="fl-mono"
                          style={{
                            fontSize: 9,
                            letterSpacing: "0.16em",
                            color: "rgba(245,245,247,0.62)",
                          }}
                        >
                          {activePassFilm.media_type === "tv"
                            ? "FEATURED SERIES"
                            : "FEATURED FILM"}
                        </div>
                        <div
                          style={{
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: "#FFFFFF",
                            marginTop: 2,
                          }}
                        >
                          {activePassFilm.title}
                        </div>
                      </div>
                      <div>
                        <div
                          className="fl-mono"
                          style={{
                            fontSize: 9,
                            letterSpacing: "0.16em",
                            color: "rgba(245,245,247,0.62)",
                          }}
                        >
                          WATCHLIST
                        </div>
                        <div
                          className="fl-mono"
                          style={{
                            fontSize: 13.5,
                            fontWeight: 700,
                            color: activeFinish.accent,
                            marginTop: 2,
                          }}
                        >
                          {guestVaultKeys.length} Title
                          {guestVaultKeys.length === 1 ? "" : "s"}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="fl-pass-poster-frame">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getFilmImageUrl(activePassFilm, "poster", isOnline, false)}
                      alt={activePassFilm.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(
                          activePassFilm.title,
                          activePassFilm.year,
                          "poster",
                          true
                        );
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="fl-reveal fl-pass-panel" style={{ "--d": "80ms" } as React.CSSProperties}>
              <div className="fl-pass-inputs">
                <div>
                  <label htmlFor="pass-name-input" className="fl-field-label">
                    Your Name
                  </label>
                  <input
                    id="pass-name-input"
                    type="text"
                    maxLength={28}
                    value={passName}
                    onChange={(e) => setPassName(e.target.value)}
                    className="fl-dark-input"
                  />
                </div>

                <div>
                  <label htmlFor="pass-handle-input" className="fl-field-label">
                    Collector Handle
                  </label>
                  <input
                    id="pass-handle-input"
                    type="text"
                    maxLength={28}
                    value={passHandle}
                    onChange={(e) => setPassHandle(e.target.value)}
                    className="fl-dark-input"
                  />
                </div>
              </div>

              <div>
                <span className="fl-field-label">Card Finish</span>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {(["crimson", "chrome", "noir"] as FinishId[]).map((fid) => (
                    <button
                      key={fid}
                      type="button"
                      onClick={() => setPassFinish(fid)}
                      className={passFinish === fid ? "fl-btn-primary" : "fl-btn-float"}
                      style={{ padding: "8px 15px", fontSize: 12 }}
                    >
                      {FINISHES[fid].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 8,
                  }}
                >
                  <span className="fl-field-label" style={{ marginBottom: 0 }}>
                    Featured Movies &amp; Series
                  </span>
                  <span className="fl-mono" style={{ fontSize: 10, color: "var(--fl-muted)" }}>
                    4 FILMS · 2 SERIES
                  </span>
                </div>
                <div className="fl-swatch-grid">
                  {swatchFilms.map((f) => {
                    const key = getFilmKey(f);
                    return (
                      <button
                        key={key}
                        type="button"
                        title={`${f.title} (${f.media_type === "tv" ? "TV Series" : "Film"})`}
                        onClick={() => setPassFilmKey(key)}
                        className={`fl-scene-swatch ${key === passFilmKey ? "active" : ""}`}
                        style={{
                          background: `linear-gradient(155deg, ${f.palette[1]}, ${f.palette[0]})`,
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getFilmImageUrl(f, "poster", isOnline, false)}
                          alt={f.title}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = fallbackPlateSvg(
                              f.title,
                              f.year,
                              "poster",
                              false
                            );
                          }}
                        />
                        <span className="fl-swatch-tag">
                          {f.media_type === "tv" ? "SERIES" : "FILM"}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ paddingTop: 4 }}>
                <button
                  type="button"
                  onClick={handleDownloadPass}
                  className="fl-btn-primary"
                  style={{ width: "100%", padding: "13px 22px" }}
                >
                  <Download style={{ width: 15, height: 15 }} />
                  <span>Download Pass</span>
                </button>
              </div>
            </div>
          </div>

          {/* 3 Membership Plans */}
          <div className="fl-plans-row fl-reveal">
            {MEMBERSHIP_PLANS.map((p) => {
              const active = p.id === selectedPlanId;
              return (
                <article
                  key={p.id}
                  onClick={() => setSelectedPlanId(p.id)}
                  className={`fl-tier-card ${active ? "active" : ""}`}
                >
                  <div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                      }}
                    >
                      <span
                        className="fl-eyebrow"
                        style={{ color: active ? "var(--fl-crimson)" : "var(--fl-muted)" }}
                      >
                        {p.badge}
                      </span>
                      {active && (
                        <span
                          className="fl-mono"
                          style={{ fontSize: 10, color: "var(--fl-ink)" }}
                        >
                          ON PASS
                        </span>
                      )}
                    </div>
                    <div
                      className="fl-display"
                      style={{ fontSize: 22, fontWeight: 700, marginTop: 8 }}
                    >
                      {p.name}
                    </div>
                    <div
                      className="fl-display"
                      style={{
                        fontSize: 34,
                        fontWeight: 800,
                        marginTop: 6,
                        lineHeight: 1,
                      }}
                    >
                      {p.price}{" "}
                      <span
                        style={{
                          fontSize: 13,
                          fontWeight: 500,
                          color: "var(--fl-muted)",
                        }}
                      >
                        {p.period}
                      </span>
                    </div>
                    <p
                      style={{
                        fontSize: 13,
                        color: "var(--fl-muted)",
                        marginTop: 8,
                        lineHeight: 1.5,
                      }}
                    >
                      {p.desc}
                    </p>
                    <ul
                      style={{
                        listStyle: "none",
                        display: "flex",
                        flexDirection: "column",
                        gap: 8,
                        marginTop: 14,
                        padding: 0,
                      }}
                    >
                      {p.perks.map((perk) => (
                        <li
                          key={perk}
                          style={{
                            fontSize: 13,
                            color: "var(--fl-ink-soft)",
                            display: "flex",
                            alignItems: "center",
                            gap: 8,
                          }}
                        >
                          <span
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: 999,
                              background: "var(--fl-crimson)",
                              flexShrink: 0,
                            }}
                          />
                          <span>{perk}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    className={active ? "fl-btn-primary" : "fl-btn-float"}
                    style={{ width: "100%", padding: "11px 16px", fontSize: 12.5 }}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlanId(p.id);
                      setAuthMode("signup");
                      setAuthOpen(true);
                    }}
                  >
                    {p.id === "free" ? "Start Free" : `Choose ${p.name}`}
                  </button>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer style={{ position: "relative", zIndex: 2, padding: "24px 0 36px" }}>
        <div
          className="fl-container"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 14,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span
              className="fl-display"
              style={{
                fontSize: 13,
                fontWeight: 800,
                letterSpacing: "0.26em",
                color: "var(--fl-ink)",
              }}
            >
              CINÉASTE
            </span>
            <span style={{ fontSize: 12.5, color: "var(--fl-muted)" }}>
              Your Second Brain for Cinema
            </span>
          </div>
          <div className="fl-mono" style={{ fontSize: 11, color: "var(--fl-muted)" }}>
            Live TMDB Archive
          </div>
        </div>
      </footer>

      {/* Landing Overlays */}
      <DossierModal
        film={dossierFilm}
        autoPlayTrailer={dossierAutoPlay}
        isOnline={isOnline}
        inVault={dossierFilm ? vaultKeysSet.has(getFilmKey(dossierFilm)) : false}
        onClose={() => setDossierFilm(null)}
        onToggleVault={toggleVaultFilm}
        onToast={showToast}
      />

      <VaultDrawer
        open={vaultOpen}
        isOnline={isOnline}
        items={vaultFilms}
        onClose={() => setVaultOpen(false)}
        onInspect={(f) => openDossier(f)}
        onRemove={toggleVaultFilm}
      />

      <div
        role="status"
        aria-live="polite"
        className={`fl-toast ${toast ? "show" : ""}`}
      >
        {toast || ""}
      </div>
    </div>

    {/* Landing Overlays rendered outside .flagship-root so zero Landing CSS resets leak */}
    <AdmissionPassModal
      isOpen={authOpen}
      onClose={() => setAuthOpen(false)}
      defaultMode={authMode}
      onSuccess={() => router.push("/dashboard")}
      onToast={showToast}
    />

    <BorderlessSearchVeil
      isOpen={searchOpen}
      onClose={() => setSearchOpen(false)}
      onToast={showToast}
    />

    <LiquidGlassProfileDock
      isOpen={profileOpen}
      onClose={() => setProfileOpen(false)}
      aura={aura}
      onChangeAura={handleChangeAura}
      onToast={showToast}
    />
    </>
  );
}
