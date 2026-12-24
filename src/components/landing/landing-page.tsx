"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Compass,
  Download,
  Film,
  Layers,
  Minus,
  Play,
  Search,
  Shield,
  Sparkles,
  Star,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { getCompositeKey, getMediaType } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { AuthModal } from "@/components/auth/auth-modal";
import type { LandingCatalogBundle } from "@/lib/landing-catalog";
import {
  FINISHES,
  GALLERY_MODE_TABS,
  HERO_KEYS,
  LANDING_RATINGS_KEY,
  PASS_PREFS_KEY,
  PILLAR_DATA,
  REALM_TABS,
  SWATCH_KEYS,
  buildInitialCatalog,
  fallbackPlateSvg,
  fetchVerifiedImdbBatch,
  formatFilmMeta,
  getFilmImageUrl,
  getFilmKey,
  loadLandingCache,
  proxyTmdb,
  saveLandingCache,
  toLibraryMovie,
  type FinishId,
  type FlagshipFilm,
  type GalleryMode,
  type RealmId,
} from "./flagship-data";
import {
  CommandSearchModal,
  DossierModal,
  VaultDrawer,
} from "./flagship-overlays";
import "./flagship-landing.css";

interface LandingPageProps {
  initialCatalog?: LandingCatalogBundle;
}

const NAV_SECTIONS = [
  { id: "act-premiere", label: "Premiere" },
  { id: "act-features", label: "Features" },
  { id: "act-slates", label: "Realms" },
  { id: "act-gallery", label: "Gallery" },
  { id: "act-pass", label: "Founding Pass" },
];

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

  // Redirect signed-in users directly to Dashboard (preserve existing app behavior)
  React.useEffect(() => {
    if (isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isAuthenticated, router]);

  // Catalog state (SSR seeds + localStorage cache + live /api/tmdb & /api/ratings hydration)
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

  // Apply cached TMDB art/overview/IMDb ratings right after mount (instant offline richness)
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
            imdb_rating: typeof hit.imdb_rating === "number" ? hit.imdb_rating : m.imdb_rating,
          };
        })
      );
    }
  }, []);

  // Hydrate missing art & verified IMDb ratings via server-side proxies when online
  React.useEffect(() => {
    if (!isOnline) return;
    let cancelled = false;

    const hydrate = async () => {
      const current = buildInitialCatalog(initialCatalog);
      const cached = loadLandingCache();
      const merged = current.map((m) => {
        const hit = cached[getFilmKey(m)];
        return hit
          ? {
              ...m,
              poster_path: m.poster_path || hit.poster_path,
              backdrop_path: m.backdrop_path || hit.backdrop_path,
              overview: hit.overview || m.overview,
              imdb_rating:
                typeof hit.imdb_rating === "number" ? hit.imdb_rating : m.imdb_rating,
            }
          : m;
      });

      // Fetch missing poster/backdrop paths via /api/tmdb (batched softly to avoid 429 bursts)
      const missing = merged.filter((m) => !m.poster_path || !m.backdrop_path);
      const BATCH = 4;
      for (let i = 0; i < missing.length && !cancelled; i += BATCH) {
        const slice = missing.slice(i, i + BATCH);
        await Promise.all(
          slice.map(async (m) => {
            const action = m.media_type === "tv" ? "tv_details" : "details";
            const data = await proxyTmdb({ action, id: m.id });
            if (!data) return;
            if (data.poster_path) m.poster_path = data.poster_path;
            if (data.backdrop_path) m.backdrop_path = data.backdrop_path;
            if (data.overview) m.overview = data.overview;
          })
        );
        if (!cancelled) {
          setCatalog(merged.map((x) => ({ ...x })));
        }
      }

      // Hydrate verified IMDb ratings via /api/ratings (never substitutes TMDB vote_average)
      const ratings = await fetchVerifiedImdbBatch(merged);
      if (cancelled) return;
      for (const m of merged) {
        const r = ratings[getFilmKey(m)];
        if (r && typeof r.imdb_rating === "number") {
          m.imdb_rating = r.imdb_rating;
        }
      }
      setCatalog(merged.map((x) => ({ ...x })));
      saveLandingCache(merged);
    };

    void hydrate();
    return () => {
      cancelled = true;
    };
  }, [isOnline, initialCatalog]);

  // Auth modal
  const [authOpen, setAuthOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");
  const openAuth = React.useCallback((mode: "signin" | "signup") => {
    setAuthMode(mode);
    setAuthOpen(true);
  }, []);

  // Overlays & toast
  const [cmdOpen, setCmdOpen] = React.useState(false);
  const [vaultOpen, setVaultOpen] = React.useState(false);
  const [vaultTab, setVaultTab] = React.useState<"watchlist" | "watched" | "favorites">("watchlist");
  const [dossierFilm, setDossierFilm] = React.useState<FlagshipFilm | null>(null);
  const [dossierAutoTrailer, setDossierAutoTrailer] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Real library-backed Watchlist / Watched / Favorites maps
  const { vaultKeys, watchedKeys, favKeys } = React.useMemo(() => {
    const v = new Set<string>();
    const w = new Set<string>();
    const f = new Set<string>();
    for (const m of library.movies || []) {
      const ck = getCompositeKey(m);
      if (isUnwatchedStatus(m.status)) v.add(ck);
      if (isWatchedStatus(m.status)) w.add(ck);
      if (m.is_favorite) f.add(ck);
    }
    return { vaultKeys: v, watchedKeys: w, favKeys: f };
  }, [library.movies]);

  const [starRatings, setStarRatings] = React.useState<Record<string, number>>({});
  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(LANDING_RATINGS_KEY);
      if (raw) setStarRatings(JSON.parse(raw));
    } catch {}
  }, []);

  const handleToggleVault = React.useCallback(
    async (film: FlagshipFilm) => {
      const k = getFilmKey(film);
      const libMovie = toLibraryMovie(film);
      if (vaultKeys.has(k)) {
        await library.removeFromWatchlist(film.id, film.media_type);
        showToast(`Removed "${film.title}" from Watchlist`);
      } else {
        await library.addToWatchlist(libMovie);
        showToast(`Saved "${film.title}" to Watchlist`);
      }
    },
    [library, vaultKeys, showToast]
  );

  const handleMarkWatched = React.useCallback(
    async (film: FlagshipFilm) => {
      await library.markWatched(toLibraryMovie(film), undefined);
      showToast(`Logged "${film.title}" in Screening Diary`);
    },
    [library, showToast]
  );

  const handleToggleFavorite = React.useCallback(
    async (film: FlagshipFilm) => {
      const k = getFilmKey(film);
      const existing = (library.movies || []).find((m) => getCompositeKey(m) === k);
      const nextFav = !favKeys.has(k);
      await library.toggleFavorite(existing || toLibraryMovie(film));
      showToast(
        nextFav
          ? `Favorited "${film.title}"`
          : `Removed "${film.title}" from Favorites`
      );
    },
    [library, favKeys, showToast]
  );

  const handleRateFilm = React.useCallback(
    (film: FlagshipFilm, stars: number) => {
      const k = getFilmKey(film);
      setStarRatings((prev) => {
        const next = { ...prev, [k]: stars };
        try {
          localStorage.setItem(LANDING_RATINGS_KEY, JSON.stringify(next));
        } catch {}
        return next;
      });
      showToast(`Rated "${film.title}" ${stars}/5`);
    },
    [showToast]
  );

  const openDossier = React.useCallback((film: FlagshipFilm, autoTrailer = false) => {
    registerFilm(film);
    setDossierAutoTrailer(autoTrailer);
    setDossierFilm(film);
  }, [registerFilm]);

  // Ambient 60fps Canvas & target RGB
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const targetRgbRef = React.useRef<[number, number, number]>([216, 190, 148]);
  const currentRgbRef = React.useRef<[number, number, number]>([216, 190, 148]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let w = 0;
    let h = 0;
    const resize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    resize();
    window.addEventListener("resize", resize);

    const motes = Array.from({ length: 34 }, () => ({
      x: Math.random() * 1600,
      y: Math.random() * 1000,
      r: 0.6 + Math.random() * 1.2,
      vx: (Math.random() - 0.5) * 0.12,
      vy: -0.07 - Math.random() * 0.16,
      a: 0.05 + Math.random() * 0.16,
    }));

    let raf = 0;
    const loop = (time: number) => {
      const t = time * 0.0003;
      for (let i = 0; i < 3; i++) {
        currentRgbRef.current[i] +=
          (targetRgbRef.current[i] - currentRgbRef.current[i]) * 0.02;
      }
      const [r, g, b] = currentRgbRef.current.map(Math.round);

      ctx.clearRect(0, 0, w, h);
      const bx = w * (0.52 + Math.sin(t) * 0.1);
      const by = h * (0.26 + Math.cos(t * 0.7) * 0.07);
      const grad = ctx.createRadialGradient(
        bx,
        by,
        20,
        bx,
        by,
        Math.max(w, h) * 0.58
      );
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.055)`);
      grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.018)`);
      grad.addColorStop(1, "rgba(4, 5, 7, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (const m of motes) {
        m.x += m.vx;
        m.y += m.vy;
        if (m.y < -10) {
          m.y = h + 10;
          m.x = Math.random() * w;
        }
        if (m.x < -10) m.x = w + 10;
        if (m.x > w + 10) m.x = -10;
        ctx.beginPath();
        ctx.arc(m.x % (w + 20), m.y, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${m.a})`;
        ctx.fill();
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, []);

  // Scroll filament + nav scroll-spy + reveal observer
  const [activeNav, setActiveNav] = React.useState("act-premiere");
  const filamentRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    const onScroll = () => {
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (filamentRef.current) {
        filamentRef.current.style.width = `${(window.scrollY / max) * 100}%`;
      }
      let cur = NAV_SECTIONS[0].id;
      for (const sec of NAV_SECTIONS) {
        const el = document.getElementById(sec.id);
        if (el && window.scrollY >= el.offsetTop - 260) cur = sec.id;
      }
      setActiveNav(cur);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) e.target.classList.add("in-view");
        }
      },
      { threshold: 0.08 }
    );
    document.querySelectorAll(".cineaste-flagship .cf-reveal").forEach((el) => io.observe(el));
    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  // ACT I — 3D Spring Hero Stage
  const [heroIdx, setHeroIdx] = React.useState(0);
  const heroStageRef = React.useRef<HTMLDivElement | null>(null);
  const heroCardElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const heroSheenElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const heroHaloElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const heroProgressRef = React.useRef<HTMLDivElement | null>(null);
  const heroTargetPosRef = React.useRef(0);
  const heroCurPosRef = React.useRef(0);
  const heroPausedRef = React.useRef(false);
  const heroMouseRef = React.useRef({ x: 0, y: 0 });
  const heroIdxRef = React.useRef(0);
  heroIdxRef.current = heroIdx;

  const heroFilms = React.useMemo(
    () => HERO_KEYS.map((k) => filmMap.get(k)).filter((x): x is FlagshipFilm => Boolean(x)),
    [filmMap]
  );
  const activeHero = heroFilms[heroIdx] || heroFilms[0];

  React.useEffect(() => {
    if (activeHero?.rgb) targetRgbRef.current = activeHero.rgb;
  }, [activeHero]);

  React.useEffect(() => {
    const stage = heroStageRef.current;
    if (!stage) return;
    let dragging = false;
    let startX = 0;
    let startTarget = 0;
    let autoProg = 0;
    let lastT = performance.now();
    let raf = 0;
    const n = heroFilms.length || 1;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      heroPausedRef.current = true;
      startX = e.clientX;
      startTarget = heroTargetPosRef.current;
    };
    const onMove = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      heroMouseRef.current = {
        x: ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2,
        y: ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2,
      };
      if (!dragging) return;
      heroTargetPosRef.current = startTarget - (e.clientX - startX) / 180;
      const snapped = ((Math.round(heroTargetPosRef.current) % n) + n) % n;
      if (snapped !== heroIdxRef.current) setHeroIdx(snapped);
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      heroPausedRef.current = false;
      heroTargetPosRef.current = Math.round(heroTargetPosRef.current);
    };

    stage.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastT);
      lastT = now;

      if (!heroPausedRef.current && window.scrollY < window.innerHeight * 0.9) {
        autoProg += dt / 6000;
        if (autoProg >= 1) {
          autoProg = 0;
          heroTargetPosRef.current = Math.round(heroTargetPosRef.current) + 1;
          setHeroIdx(((Math.round(heroTargetPosRef.current) % n) + n) % n);
        }
      }
      if (heroProgressRef.current) {
        heroProgressRef.current.style.width = `${Math.min(100, autoProg * 100).toFixed(1)}%`;
      }

      heroCurPosRef.current += (heroTargetPosRef.current - heroCurPosRef.current) * 0.1;
      const scrollZ = Math.min(100, window.scrollY * 0.18);

      for (let idx = 0; idx < n; idx++) {
        const el = heroCardElsRef.current[idx];
        if (!el) continue;
        let diff = idx - heroCurPosRef.current;
        while (diff > n / 2) diff -= n;
        while (diff < -n / 2) diff += n;
        const absD = Math.abs(diff);
        const isCenter = absD < 0.45;

        const tx = diff * (window.innerWidth < 640 ? 104 : 148);
        const tz = (isCenter ? 106 - absD * 130 : -60 - absD * 60) - scrollZ;
        const ry = isCenter
          ? heroMouseRef.current.x * 12 - diff * 26
          : -Math.sign(diff) * Math.min(50, 26 + absD * 12);
        const rx = isCenter ? -heroMouseRef.current.y * 9 : 0;
        const sc = Math.max(0.68, 1.03 - absD * 0.13);
        const op = Math.max(0, 1 - absD * 0.28);
        const blur = isCenter ? 0 : Math.min(3.5, (absD - 0.45) * 1.4);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, 0px, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        el.style.zIndex = String(Math.round(50 - absD * 10));
        el.style.opacity = op.toFixed(2);
        el.style.filter = blur > 0.1 ? `blur(${blur.toFixed(1)}px)` : "none";

        const halo = heroHaloElsRef.current[idx];
        if (halo) halo.style.opacity = isCenter ? "0.75" : "0";
        const sheen = heroSheenElsRef.current[idx];
        if (sheen) {
          sheen.style.opacity = isCenter ? "1" : "0";
          if (isCenter) {
            const sx = Math.round((heroMouseRef.current.x * 0.5 + 0.5) * 100);
            const sy = Math.round((heroMouseRef.current.y * 0.5 + 0.5) * 100);
            sheen.style.background = `radial-gradient(circle 190px at ${sx}% ${sy}%, rgba(255,255,255,0.20), rgba(216,190,148,0.08) 45%, transparent 72%)`;
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      stage.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [heroFilms.length]);

  const stepHero = React.useCallback(
    (dir: number) => {
      const n = heroFilms.length || 1;
      heroTargetPosRef.current = Math.round(heroTargetPosRef.current) + dir;
      setHeroIdx(((Math.round(heroTargetPosRef.current) % n) + n) % n);
    },
    [heroFilms.length]
  );

  // ACT II — Pillars
  const [activePillar, setActivePillar] = React.useState(0);

  // ACT III — Kinetic Widescreen Slates
  const [realm, setRealm] = React.useState<RealmId>("blockbusters");
  const [activeSlateIdx, setActiveSlateIdx] = React.useState(0);
  const realmTabsRef = React.useRef<HTMLDivElement | null>(null);
  const realmIndRef = React.useRef<HTMLDivElement | null>(null);

  const realmFilms = React.useMemo(() => {
    const inRealm = catalog.filter((m) => m.realms.includes(realm));
    const rest = catalog.filter((m) => !m.realms.includes(realm));
    return [...inRealm, ...rest].slice(0, 6);
  }, [catalog, realm]);

  const syncIndicator = React.useCallback(
    (wrap: HTMLDivElement | null, ind: HTMLDivElement | null) => {
      const active = wrap?.querySelector<HTMLButtonElement>(".cf-sliding-tab-btn.active");
      if (!wrap || !ind || !active) return;
      ind.style.width = `${active.offsetWidth}px`;
      ind.style.transform = `translateX(${active.offsetLeft - 4}px)`;
    },
    []
  );

  React.useEffect(() => {
    syncIndicator(realmTabsRef.current, realmIndRef.current);
  }, [realm, syncIndicator]);

  // ACT IV — 3D Spatial Gallery
  const [galleryMode, setGalleryMode] = React.useState<GalleryMode>("carousel");
  const [galleryIdx, setGalleryIdx] = React.useState(0);
  const [scrubberVal, setScrubberVal] = React.useState(0);
  const galleryTabsRef = React.useRef<HTMLDivElement | null>(null);
  const galleryIndRef = React.useRef<HTMLDivElement | null>(null);
  const galleryVpRef = React.useRef<HTMLDivElement | null>(null);
  const gallerySlabElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const galleryTargetRef = React.useRef(0);
  const galleryCurRef = React.useRef(0);
  const galleryVelRef = React.useRef(0);
  const galleryMouseRef = React.useRef({ x: 0, y: 0 });
  const galleryModeRef = React.useRef<GalleryMode>("carousel");
  galleryModeRef.current = galleryMode;
  const galleryIdxRef = React.useRef(0);
  galleryIdxRef.current = galleryIdx;

  const galleryFilms = React.useMemo(() => catalog.slice(0, 12), [catalog]);
  const activeGalleryFilm = galleryFilms[galleryIdx] || galleryFilms[0];

  React.useEffect(() => {
    syncIndicator(galleryTabsRef.current, galleryIndRef.current);
  }, [galleryMode, syncIndicator]);

  React.useEffect(() => {
    const vp = galleryVpRef.current;
    if (!vp) return;
    const n = galleryFilms.length || 12;
    const curState = galleryFilms.map(() => ({ x: 0, y: 0, z: 0, rx: 0, ry: 0, s: 1, o: 1 }));
    let dragging = false;
    let lastX = 0;
    let raf = 0;

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest?.(".cf-gallery-hud")) return;
      dragging = true;
      lastX = e.clientX;
      galleryVelRef.current = 0;
    };
    const onMove = (e: PointerEvent) => {
      const r = vp.getBoundingClientRect();
      galleryMouseRef.current = {
        x: ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2,
        y: ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2,
      };
      if (!dragging) return;
      const dx = e.clientX - lastX;
      lastX = e.clientX;
      galleryTargetRef.current -= dx * 0.012;
      galleryVelRef.current = -dx * 0.008;
    };
    const onUp = () => {
      dragging = false;
    };

    vp.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);

    const tick = () => {
      if (!dragging) {
        galleryTargetRef.current += galleryVelRef.current;
        galleryVelRef.current *= 0.92;
      }
      if (galleryModeRef.current === "corridor") {
        galleryTargetRef.current = Math.max(0, Math.min(n - 1, galleryTargetRef.current));
      }
      galleryCurRef.current += (galleryTargetRef.current - galleryCurRef.current) * 0.1;

      const normIdx = ((Math.round(galleryCurRef.current) % n) + n) % n;
      if (normIdx !== galleryIdxRef.current) {
        setGalleryIdx(normIdx);
        setScrubberVal(normIdx * 100);
      }

      const radius = window.innerWidth < 640 ? 250 : 400;

      for (let idx = 0; idx < n; idx++) {
        const el = gallerySlabElsRef.current[idx];
        if (!el) continue;
        let tx = 0;
        let ty = 0;
        let tz = 0;
        let rx = 0;
        let ry = 0;
        let sc = 1;
        let op = 1;

        if (galleryModeRef.current === "carousel") {
          const angle = ((idx - galleryCurRef.current) / n) * Math.PI * 2;
          tx = Math.sin(angle) * radius;
          tz = Math.cos(angle) * radius - radius * 0.65;
          ry = (angle * 180) / Math.PI;
          rx = -galleryMouseRef.current.y * 5;
          sc = 0.78 + ((Math.cos(angle) + 1) / 2) * 0.34;
          op = 0.25 + ((Math.cos(angle) + 1) / 2) * 0.75;
        } else if (galleryModeRef.current === "corridor") {
          const d = idx - galleryCurRef.current;
          const side = idx % 2 === 0 ? -1 : 1;
          tx = side * (window.innerWidth < 640 ? 102 : 192) + galleryMouseRef.current.x * 24;
          ty = d * 10 + galleryMouseRef.current.y * 16;
          tz = -d * 210 + 90;
          ry = -side * 24;
          sc = Math.max(0.55, 1.08 - Math.abs(d) * 0.1);
          op = d < -1.1 ? 0 : Math.max(0, 1 - Math.abs(d) * 0.22);
        } else {
          const col = idx % 4;
          const row = Math.floor(idx / 4);
          const gapX = window.innerWidth < 640 ? 106 : 188;
          const gapY = window.innerWidth < 640 ? 118 : 150;
          tx = (col - 1.5) * gapX;
          ty = (row - 1) * gapY;
          const isFocus = idx === galleryIdxRef.current;
          tz = (isFocus ? 75 : -40) - Math.abs(col - 1.5) * 18;
          ry = galleryMouseRef.current.x * 16;
          rx = -galleryMouseRef.current.y * 14;
          sc = isFocus ? 0.88 : 0.72;
          op = isFocus ? 1 : 0.76;
        }

        const c = curState[idx];
        c.x += (tx - c.x) * 0.14;
        c.y += (ty - c.y) * 0.14;
        c.z += (tz - c.z) * 0.14;
        c.rx += (rx - c.rx) * 0.14;
        c.ry += (ry - c.ry) * 0.14;
        c.s += (sc - c.s) * 0.14;
        c.o += (op - c.o) * 0.14;

        el.style.transform = `translate3d(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px, ${c.z.toFixed(1)}px) rotateX(${c.rx.toFixed(1)}deg) rotateY(${c.ry.toFixed(1)}deg) scale(${c.s.toFixed(3)})`;
        el.style.opacity = c.o.toFixed(2);
        el.style.zIndex = String(Math.round(c.z + 1000));
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      vp.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [galleryFilms.length]);

  // Global keyboard shortcuts (Cmd+K, Esc, Left/Right Hero)
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((p) => !p);
      } else if (e.key === "Escape") {
        setCmdOpen(false);
        setDossierFilm(null);
        setVaultOpen(false);
        setAuthOpen(false);
      } else if (
        !["INPUT", "TEXTAREA"].includes(document.activeElement?.tagName || "") &&
        !cmdOpen &&
        !dossierFilm &&
        !authOpen
      ) {
        if (e.key === "ArrowRight") stepHero(1);
        else if (e.key === "ArrowLeft") stepHero(-1);
      }
    };
    window.addEventListener("keydown", onKey);
    const onResize = () => {
      syncIndicator(realmTabsRef.current, realmIndRef.current);
      syncIndicator(galleryTabsRef.current, galleryIndRef.current);
    };
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [cmdOpen, dossierFilm, authOpen, stepHero, syncIndicator]);

  // ACT V — 3D Holographic Founding Pass
  const [passName, setPassName] = React.useState("Your Name");
  const [passHandle, setPassHandle] = React.useState("@cineaste");
  const [passFinish, setPassFinish] = React.useState<FinishId>("gold");
  const [passScene, setPassScene] = React.useState("movie:693134");
  const passCardRef = React.useRef<HTMLDivElement | null>(null);
  const passFoilRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(PASS_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.name) setPassName(parsed.name);
        if (parsed.handle) setPassHandle(parsed.handle);
        if (parsed.finish && parsed.finish in FINISHES) setPassFinish(parsed.finish);
        if (parsed.scene) setPassScene(parsed.scene);
      } else if (user?.display_name && !user.display_name.toLowerCase().includes("guest")) {
        setPassName(user.display_name);
        if (user.handle) setPassHandle(`@${user.handle.replace(/^@/, "")}`);
      }
    } catch {}
  }, [user?.display_name, user?.handle]);

  React.useEffect(() => {
    try {
      localStorage.setItem(
        PASS_PREFS_KEY,
        JSON.stringify({ name: passName, handle: passHandle, finish: passFinish, scene: passScene })
      );
    } catch {}
  }, [passName, passHandle, passFinish, passScene]);

  React.useEffect(() => {
    const card = passCardRef.current;
    const foil = passFoilRef.current;
    if (!card || !foil) return;
    let trx = 0;
    let try_ = 0;
    let crx = 0;
    let cry = 0;
    let gx = 40;
    let gy = 30;
    let raf = 0;

    const onMove = (e: MouseEvent) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      trx = (0.5 - py) * 16;
      try_ = (px - 0.5) * 18;
      gx = Math.round(px * 100);
      gy = Math.round(py * 100);
    };
    const onLeave = () => {
      trx = 0;
      try_ = 0;
    };
    card.addEventListener("mousemove", onMove);
    card.addEventListener("mouseleave", onLeave);

    const tick = () => {
      crx += (trx - crx) * 0.12;
      cry += (try_ - cry) * 0.12;
      const f = FINISHES[passFinish];
      card.style.transform = `rotateX(${crx.toFixed(2)}deg) rotateY(${cry.toFixed(2)}deg)`;
      foil.style.background = `radial-gradient(circle 250px at ${gx}% ${gy}%, ${f.sheen}, rgba(245,242,235,0.08) 45%, transparent 72%)`;
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
      card.removeEventListener("mousemove", onMove);
      card.removeEventListener("mouseleave", onLeave);
    };
  }, [passFinish]);

  const activeFinish = FINISHES[passFinish];
  const passFilm = filmMap.get(passScene) || catalog[0];

  const downloadPassPng = React.useCallback(() => {
    const f = FINISHES[passFinish];
    const m = passFilm;
    const canvas = document.createElement("canvas");
    canvas.width = 1200;
    canvas.height = 740;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const finishDraw = () => {
      const g = ctx.createLinearGradient(0, 0, 1200, 740);
      g.addColorStop(0, "rgba(4,5,7,0.82)");
      g.addColorStop(0.5, "rgba(4,5,7,0.48)");
      g.addColorStop(1, "rgba(4,5,7,0.92)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 1200, 740);

      const sheen = ctx.createRadialGradient(380, 200, 30, 380, 200, 560);
      sheen.addColorStop(0, f.sheen);
      sheen.addColorStop(1, "rgba(4,5,7,0)");
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, 1200, 740);

      ctx.fillStyle = "#F5F2EB";
      ctx.font = '700 22px "Sora", sans-serif';
      ctx.fillText("CINÉASTE", 64, 104);

      ctx.fillStyle = f.accent;
      ctx.font = '500 20px "JetBrains Mono", monospace';
      ctx.textAlign = "right";
      ctx.fillText("FOUNDING NO. 0042", 1136, 104);

      ctx.textAlign = "left";
      ctx.fillStyle = "#F5F2EB";
      ctx.font = '700 74px "Sora", sans-serif';
      ctx.fillText(passName || "Cinephile", 64, 380);

      ctx.fillStyle = "#D0CBC0";
      ctx.font = '500 26px "JetBrains Mono", monospace';
      ctx.fillText(passHandle || "@cineaste", 64, 428);

      ctx.fillStyle = f.accent;
      ctx.font = '500 20px "JetBrains Mono", monospace';
      ctx.fillText(`${vaultKeys.size} TITLES IN VAULT`, 64, 668);

      ctx.textAlign = "right";
      ctx.fillStyle = "#F5F2EB";
      ctx.fillText(m.title.toUpperCase(), 1136, 668);

      const a = document.createElement("a");
      a.download = `cineaste-pass-${(passName || "member").toLowerCase().replace(/\s+/g, "-")}.png`;
      a.href = canvas.toDataURL("image/png");
      a.click();
      showToast("Downloaded 1200×740 Founding Pass PNG");
    };

    const bg = ctx.createLinearGradient(0, 0, 1200, 740);
    bg.addColorStop(
      0,
      passFinish === "crimson" ? "#1E0F12" : passFinish === "platinum" ? "#161A22" : "#1A160E"
    );
    bg.addColorStop(1, "#040507");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 1200, 740);

    if (isOnline && m.backdrop_path) {
      const im = new Image();
      im.crossOrigin = "anonymous";
      im.onload = () => {
        try {
          ctx.drawImage(im, 0, 0, 1200, 740);
        } catch {}
        finishDraw();
      };
      im.onerror = finishDraw;
      im.src = getFilmImageUrl(m, "backdrop", isOnline);
    } else {
      finishDraw();
    }
  }, [passFinish, passFilm, passName, passHandle, vaultKeys.size, isOnline, showToast]);

  // Vault Drawer items resolved from library + catalog
  const drawerItems = React.useMemo<FlagshipFilm[]>(() => {
    const keySet =
      vaultTab === "watched" ? watchedKeys : vaultTab === "favorites" ? favKeys : vaultKeys;
    const out: FlagshipFilm[] = [];
    keySet.forEach((ck) => {
      const known = filmMap.get(ck);
      if (known) {
        out.push(known);
        return;
      }
      const lib = (library.movies || []).find((m) => getCompositeKey(m) === ck);
      if (lib) {
        out.push({
          id: Number(lib.tmdb_id || lib.id),
          media_type: getMediaType(lib),
          title: lib.title,
          year: String(lib.release_date || lib.first_air_date || "").slice(0, 4) || "TBA",
          lang: (lib.original_language || "World").toUpperCase(),
          director: lib.director || "",
          genres: [],
          rgb: [216, 190, 148],
          realms: [],
          overview: lib.overview || "",
          poster_path: lib.poster_path,
          backdrop_path: lib.backdrop_path,
        });
      }
    });
    return out;
  }, [vaultTab, vaultKeys, watchedKeys, favKeys, filmMap, library.movies]);

  const activeHeroInVault = activeHero ? vaultKeys.has(getFilmKey(activeHero)) : false;
  const activeGalleryInVault = activeGalleryFilm ? vaultKeys.has(getFilmKey(activeGalleryFilm)) : false;

  return (
    <div className="cineaste-flagship">
      <canvas ref={canvasRef} className="cf-ambient-canvas" aria-hidden="true" />
      <div className="cf-scroll-track" aria-hidden="true">
        <div ref={filamentRef} className="cf-scroll-filament" />
      </div>

      {/* 0. BORDERLESS FLOATING SMOKED-GLASS NAVBAR */}
      <header className="cf-navbar-wrap">
        <div className="cf-navbar smoked-glass">
          <a href="#act-premiere" className="cf-brand">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65">
              <circle cx="12" cy="12" r="9.5" stroke="#F5F2EB" />
              <circle cx="12" cy="12" r="3" fill="#D8BE94" stroke="none" />
            </svg>
            <span>CINÉASTE</span>
          </a>

          <nav className="cf-nav-links" aria-label="Primary">
            {NAV_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`cf-nav-link ${activeNav === s.id ? "active" : ""}`}
              >
                {s.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              aria-label="Command Search"
              onClick={() => setCmdOpen(true)}
              className="pill-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs text-[#D0CBC0]"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="cf-mono text-[10.5px] text-[#D8BE94] hidden sm:inline">⌘K</span>
            </button>

            <button
              type="button"
              onClick={() => setVaultOpen(true)}
              className="pill-glass inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs"
            >
              <Bookmark className="w-3.5 h-3.5 text-[#D8BE94]" />
              <span className="hidden sm:inline">Vault</span>
              <span className="cf-mono text-[11px] text-[#D8BE94]">{vaultKeys.size}</span>
            </button>

            {isAuthenticated ? (
              <Link href="/dashboard" className="btn-ivory px-4 py-1.5 text-xs">
                Dashboard
              </Link>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => openAuth("signin")}
                  className="hidden sm:inline-flex px-3 py-1.5 text-xs font-medium text-[#D0CBC0] hover:text-[#F5F2EB]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="btn-ivory px-4 py-1.5 text-xs"
                >
                  Start Free
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 1. ACT I — 3D ANAMORPHIC PREMIERE STAGE */}
      <section id="act-premiere" className="cf-premiere">
        <div className="cf-hero-bg-layer">
          {activeHero && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={getFilmKey(activeHero)}
              src={getFilmImageUrl(activeHero, "backdrop", isOnline, false)}
              alt=""
              onError={(e) => {
                e.currentTarget.src = fallbackPlateSvg(activeHero.title, activeHero.year, "backdrop", false);
              }}
              className="cf-hero-bg-img"
              style={{ opacity: 0.72 }}
            />
          )}
          <div className="cf-hero-vignette" />
        </div>

        <div className="cf-container">
          <div className="cf-hero-grid">
            <div>
              <div className="cf-status-pill smoked-glass">
                <span className="cf-status-dot" />
                <span>
                  {isOnline
                    ? "THE PERSONAL CINEMA PLATFORM · LIVE TMDB"
                    : "OFFLINE ARCHIVE · LOCAL VAULT READY"}
                </span>
              </div>

              <h1 className="cf-hero-headline">
                {["Every", "film", "you", "love."].map((w, i) => (
                  <span
                    key={w}
                    className="cf-hero-word"
                    style={{ animationDelay: `${0.04 + i * 0.06}s` }}
                  >
                    {w}
                  </span>
                ))}
                <span className="cf-hero-serif-accent">
                  Discovered, remembered, yours.
                </span>
              </h1>

              <p className="cf-body-copy mt-4">
                CINÉASTE is your distraction-free cinema discovery engine and personal film archive. Explore global blockbusters, Indian masterpieces, and world auteurs — build a smart watchlist, log every screening, and decode your living Taste DNA.
              </p>

              <div className="mt-6 flex flex-wrap gap-2.5">
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? router.push("/dashboard") : openAuth("signup"))}
                  className="btn-ivory px-6 py-3 text-[13.5px]"
                >
                  <span>Enter Your Cinema</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => activeHero && openDossier(activeHero, true)}
                  className="smoked-glass inline-flex items-center gap-2 px-5 py-3 rounded-full text-[13px] font-medium"
                >
                  <Play className="w-3.5 h-3.5 text-[#D8BE94]" />
                  <span>Watch Trailer</span>
                </button>
                <button
                  type="button"
                  onClick={() => activeHero && void handleToggleVault(activeHero)}
                  className="smoked-glass inline-flex items-center gap-2 px-4 py-3 rounded-full text-[13px] font-medium"
                >
                  {activeHeroInVault ? (
                    <Check className="w-3.5 h-3.5 text-[#D8BE94]" />
                  ) : (
                    <Bookmark className="w-3.5 h-3.5 text-[#D8BE94]" />
                  )}
                  <span>{activeHeroInVault ? "Queued" : "Queue Active"}</span>
                </button>
              </div>

              <div className="cf-proof-strip smoked-glass">
                <div className="flex flex-col gap-1">
                  <div className="cf-display flex items-center gap-1.5 text-[13px] font-semibold">
                    <Film className="w-3.5 h-3.5 text-[#D8BE94]" />
                    <span>1M+ Titles</span>
                  </div>
                  <span className="text-xs text-[#8E897F]">Live TMDB films &amp; series</span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="cf-display flex items-center gap-1.5 text-[13px] font-semibold">
                    <Compass className="w-3.5 h-3.5 text-[#D8BE94]" />
                    <span>5 Realms</span>
                  </div>
                  <span className="text-xs text-[#8E897F]">Indian, Global &amp; Auteurs</span>
                </div>
                <div className="flex flex-col items-start gap-1">
                  <div className="cf-display flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap">
                    <Bookmark className="w-3.5 h-3.5 text-[#D8BE94] shrink-0" />
                    <span>Watchlist</span>
                  </div>
                  <span className="text-xs text-[#8E897F]">Track, rate &amp; diary</span>
                </div>
                <div className="flex flex-col gap-1">
                  <div className="cf-display flex items-center gap-1.5 text-[13px] font-semibold">
                    <Shield className="w-3.5 h-3.5 text-[#D8BE94]" />
                    <span>Zero Ads</span>
                  </div>
                  <span className="text-xs text-[#8E897F]">Pure obsidian focus</span>
                </div>
              </div>
            </div>

            {/* Right: 7-Film 3D Spring-Physics Poster Stage */}
            <div className="relative flex flex-col items-center select-none">
              <div
                ref={heroStageRef}
                className="cf-hero-3d-stage"
                onMouseEnter={() => {
                  heroPausedRef.current = true;
                }}
                onMouseLeave={() => {
                  heroPausedRef.current = false;
                  heroMouseRef.current = { x: 0, y: 0 };
                }}
              >
                {heroFilms.map((m, idx) => (
                  <div
                    key={getFilmKey(m)}
                    ref={(el) => {
                      heroCardElsRef.current[idx] = el;
                    }}
                    onClick={() => {
                      if (idx === heroIdx) openDossier(m, false);
                      else {
                        const n = heroFilms.length;
                        let diff = idx - (((Math.round(heroTargetPosRef.current) % n) + n) % n);
                        if (diff > n / 2) diff -= n;
                        if (diff < -n / 2) diff += n;
                        heroTargetPosRef.current += diff;
                        setHeroIdx(idx);
                      }
                    }}
                    className="cf-hero-3d-card"
                  >
                    <div
                      ref={(el) => {
                        heroHaloElsRef.current[idx] = el;
                      }}
                      className="absolute -inset-4 rounded-[30px] blur-[36px] -z-10 opacity-0 transition-opacity duration-500 pointer-events-none"
                      style={{ background: `rgba(${m.rgb.join(",")}, 0.45)` }}
                    />
                    <div className="cf-hero-3d-poster-box">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(m, "poster", isOnline)}
                        alt={m.title}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                        }}
                        className="w-full h-full object-cover pointer-events-none"
                      />
                      <div
                        ref={(el) => {
                          heroSheenElsRef.current[idx] = el;
                        }}
                        className="absolute inset-0 pointer-events-none opacity-0 transition-opacity duration-300"
                      />
                    </div>
                    <div className="cf-hero-3d-reflection" aria-hidden="true">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(m, "poster", isOnline)}
                        alt=""
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>

              {activeHero && (
                <div className="smoked-glass relative w-full max-w-[630px] mt-3 rounded-[22px] p-4 sm:px-5 overflow-hidden z-10">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex-1 min-w-[210px]">
                      <div className="cf-mono text-[11px] tracking-[0.14em] text-[#D8BE94]">
                        {formatFilmMeta(activeHero)}
                      </div>
                      <h2 className="cf-display mt-1 text-[19px] font-semibold text-[#F5F2EB]">
                        {activeHero.title}
                      </h2>
                      <p className="mt-1 text-[13.5px] text-[#D0CBC0] truncate">
                        {activeHero.overview}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        aria-label="Previous film"
                        onClick={() => stepHero(-1)}
                        className="pill-glass w-8 h-8 rounded-full inline-flex items-center justify-center"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label="Next film"
                        onClick={() => stepHero(1)}
                        className="pill-glass w-8 h-8 rounded-full inline-flex items-center justify-center"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openDossier(activeHero, false)}
                        className="pill-glass px-3.5 py-2 rounded-full text-xs font-medium"
                      >
                        Inspect Dossier
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleToggleVault(activeHero)}
                        className="btn-ivory px-3.5 py-2 text-xs"
                      >
                        {activeHeroInVault ? "Queued" : "+ Queue"}
                      </button>
                    </div>
                  </div>
                  <div className="absolute left-0 right-0 bottom-0 h-[2px] bg-white/5">
                    <div
                      ref={heroProgressRef}
                      className="h-full w-0 bg-[#D8BE94] shadow-[0_0_10px_#D8BE94]"
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 2. ACT II — WHAT IS CINÉASTE? */}
      <section id="act-features" className="cf-section-pad">
        <div className="cf-container">
          <div className="cf-reveal mb-11">
            <div className="cf-eyebrow">01 &middot; INSIDE THE PLATFORM</div>
            <h2 className="cf-section-title">
              Everything a serious film lover needs.
              <span className="cf-serif italic font-normal text-[#D8BE94] block">
                Nothing that gets in the way.
              </span>
            </h2>
            <p className="cf-body-copy mt-4">
              CINÉASTE replaces scattered notes, ad-heavy databases, and shallow streaming queues with one unified personal cinema room. Hover or click any pillar below to inspect how the platform works.
            </p>
          </div>

          <div className="cf-pillars-grid cf-reveal">
            <div className="flex flex-col gap-3">
              {PILLAR_DATA.map((p, idx) => {
                const Icon = [Compass, Bookmark, Sparkles, Layers][idx];
                const isAct = activePillar === idx;
                return (
                  <button
                    key={p.num}
                    type="button"
                    onClick={() => setActivePillar(idx)}
                    onMouseEnter={() => setActivePillar(idx)}
                    className={`cf-pillar-btn ${isAct ? "active" : ""}`}
                  >
                    <div className="cf-mono text-[11px] tracking-[0.16em] text-[#D8BE94] inline-flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5" />
                      <span>{p.num}</span>
                    </div>
                    <div className="cf-display mt-2 text-[18px] font-semibold text-[#F5F2EB]">
                      {p.title}
                    </div>
                    <p className="mt-2 text-[14.5px] leading-[1.65] text-[#D0CBC0]">
                      {p.desc}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="tonal-surface lg:sticky lg:top-24 rounded-[26px] p-7 flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <span className="cf-eyebrow">{PILLAR_DATA[activePillar].eyebrow}</span>
                <span className="cf-mono text-[11px] text-[#8E897F]">
                  {PILLAR_DATA[activePillar].tag}
                </span>
              </div>

              <div className="relative rounded-[18px] overflow-hidden min-h-[280px] bg-[#0A0B0F]">
                {activePillar === 0 && (() => {
                  const m = filmMap.get("movie:743563") || catalog[0];
                  return (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(m, "backdrop", isOnline, false)}
                        alt={m.title}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "backdrop", false);
                        }}
                        className="absolute inset-0 w-full h-full object-cover opacity-55"
                      />
                      <div
                        className="absolute inset-0"
                        style={{
                          background: "linear-gradient(180deg, rgba(4,5,7,0.35) 0%, rgba(4,5,7,0.95) 100%)",
                        }}
                      />
                      <div className="relative z-10 p-6 flex flex-col justify-between min-h-[280px]">
                        <button
                          type="button"
                          onClick={() => setCmdOpen(true)}
                          className="smoked-glass flex items-center justify-between px-4 py-2.5 rounded-[14px] text-left"
                        >
                          <span className="text-[13px] text-[#D0CBC0]">
                            Search &ldquo;Tamil thriller&rdquo; or &ldquo;Denis Villeneuve&rdquo;...
                          </span>
                          <span className="cf-mono text-[10.5px] text-[#D8BE94]">⌘K</span>
                        </button>
                        <div>
                          <div className="flex flex-wrap gap-1.5 mb-3">
                            {["Tamil", "Malayalam", "Korean", "Sci-Fi", "Noir"].map((t) => (
                              <span
                                key={t}
                                className="pill-glass px-3 py-1 rounded-full text-[11.5px] text-[#F5F2EB]"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                          <div className="cf-display text-lg font-semibold">
                            {m.title} ({m.year})
                          </div>
                          <div className="text-[13.5px] text-[#D0CBC0] mt-0.5">
                            Instant trailer, cast portraits &amp; regional context.
                          </div>
                        </div>
                      </div>
                    </>
                  );
                })()}

                {activePillar === 1 && (
                  <div className="p-5 flex flex-col gap-3">
                    <div className="cf-mono text-[10.5px] tracking-[0.16em] text-[#D8BE94]">
                      INTERACTIVE WATCHLIST TO DIARY
                    </div>
                    {["movie:693134", "movie:410331", "movie:496243"]
                      .map((k) => filmMap.get(k))
                      .filter((x): x is FlagshipFilm => Boolean(x))
                      .map((m) => {
                        const isW = watchedKeys.has(getFilmKey(m));
                        return (
                          <div
                            key={getFilmKey(m)}
                            className="pill-glass flex items-center gap-3 p-2.5 rounded-[14px]"
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getFilmImageUrl(m, "poster", isOnline)}
                              alt={m.title}
                              onError={(e) => {
                                e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                              }}
                              className="w-9 aspect-[2/3] rounded-[8px] object-cover bg-[#11131A]"
                            />
                            <div className="flex-1 min-w-0">
                              <div className="cf-display text-[13.5px] font-semibold text-[#F5F2EB] truncate">
                                {m.title}
                              </div>
                              <div className="cf-mono text-[10.5px] text-[#8E897F]">
                                {formatFilmMeta(m)}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => void handleMarkWatched(m)}
                              className={
                                isW
                                  ? "pill-glass px-3 py-1.5 rounded-full text-[11.5px]"
                                  : "btn-ivory px-3 py-1.5 text-[11.5px]"
                              }
                            >
                              {isW ? "Logged" : "Mark Watched"}
                            </button>
                          </div>
                        );
                      })}
                  </div>
                )}

                {activePillar === 2 && (
                  <div className="p-6 flex flex-col gap-4">
                    <div className="flex justify-between items-baseline">
                      <span className="cf-mono text-[10.5px] tracking-[0.16em] text-[#D8BE94]">
                        LIVE CINEMA TASTE DNA
                      </span>
                      <span className="cf-mono text-[11px] text-[#D0CBC0]">MEAN 4.7 / 5</span>
                    </div>
                    {[
                      { label: "Sci-Fi & Mystery", pct: 42 },
                      { label: "Tamil & Malayalam Craft", pct: 34 },
                      { label: "World Auteurs & Thrillers", pct: 24 },
                    ].map((b) => (
                      <div key={b.label}>
                        <div className="flex justify-between text-[13.5px] text-[#F5F2EB] mb-1.5">
                          <span>{b.label}</span>
                          <span className="cf-mono text-[#D8BE94]">{b.pct}%</span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-[#D8BE94]"
                            style={{ width: `${b.pct}%` }}
                          />
                        </div>
                      </div>
                    ))}
                    <div className="text-[13px] text-[#D0CBC0] pt-1">
                      Archetype:{" "}
                      <strong className="text-[#F5F2EB]">Nocturnal World-Cinema Archivist</strong>
                    </div>
                  </div>
                )}

                {activePillar === 3 && (
                  <div className="p-6 flex flex-col items-center justify-center min-h-[280px] gap-4">
                    <div className="relative h-[168px] w-[240px] flex items-center justify-center">
                      {["movie:410331", "movie:335984", "movie:496243"]
                        .map((k) => filmMap.get(k))
                        .filter((x): x is FlagshipFilm => Boolean(x))
                        .map((m, i) => {
                          const off = i - 1;
                          return (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={getFilmKey(m)}
                              src={getFilmImageUrl(m, "poster", isOnline)}
                              alt={m.title}
                              onError={(e) => {
                                e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                              }}
                              className="absolute w-[104px] aspect-[2/3] rounded-[14px] object-cover shadow-[0_20px_44px_rgba(0,0,0,0.9)] bg-[#11131A]"
                              style={{
                                transform: `translateX(${off * 52}px) rotate(${off * 8}deg)`,
                                zIndex: i === 1 ? 3 : 1,
                              }}
                            />
                          );
                        })}
                    </div>
                    <div className="text-center">
                      <div className="cf-display text-base font-semibold text-[#F5F2EB]">
                        Midnight Thrillers &amp; Noir
                      </div>
                      <div className="cf-mono text-[10.5px] text-[#D8BE94] mt-1">
                        PRIVATE VAULT &middot; INSTANT JSON / CSV BACKUP
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div>
                <div className="cf-mono text-[11px] tracking-[0.16em] text-[#D8BE94] mb-3">
                  KEY HIGHLIGHTS
                </div>
                <ul className="space-y-2.5 text-[14.5px] text-[#D0CBC0]">
                  {PILLAR_DATA[activePillar].highlights.map((h) => (
                    <li key={h} className="flex gap-2.5 items-start">
                      <Check className="w-4 h-4 text-[#D8BE94] shrink-0 mt-1" />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. ACT III — KINETIC EXPANDING WIDESCREEN SLATES */}
      <section id="act-slates" className="cf-section-pad">
        <div className="cf-container">
          <div className="cf-reveal flex flex-wrap items-end justify-between gap-6 mb-10">
            <div className="max-w-[620px]">
              <div className="cf-eyebrow">02 &middot; CURATED DISCOVERY REALMS</div>
              <h2 className="cf-section-title">
                Five worlds of cinema,{" "}
                <span className="cf-serif italic font-normal text-[#D8BE94]">
                  choreographed in living dark.
                </span>
              </h2>
              <p className="cf-body-copy mt-3">
                Switch between five dedicated discovery realms below. Hover or click any widescreen blade to expand the frame, read its story, watch its trailer, or add it directly to your personal vault.
              </p>
            </div>

            <div ref={realmTabsRef} className="cf-sliding-tabs smoked-glass no-scrollbar">
              <div ref={realmIndRef} className="cf-sliding-indicator" />
              {REALM_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRealm(t.id);
                    setActiveSlateIdx(0);
                  }}
                  className={`cf-sliding-tab-btn ${realm === t.id ? "active" : ""}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="cf-slates-container cf-reveal no-scrollbar">
            {realmFilms.map((m, idx) => {
              const active = idx === activeSlateIdx;
              const inV = vaultKeys.has(getFilmKey(m));
              return (
                <div
                  key={`${realm}-${getFilmKey(m)}`}
                  onMouseEnter={() => {
                    if (typeof window !== "undefined" && window.innerWidth >= 1024) {
                      setActiveSlateIdx(idx);
                    }
                  }}
                  onClick={() => setActiveSlateIdx(idx)}
                  className={`cf-slate-blade ${active ? "active" : ""}`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(m, active ? "backdrop" : "poster", isOnline, false)}
                    alt={m.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(
                        m.title,
                        m.year,
                        active ? "backdrop" : "poster",
                        false
                      );
                    }}
                    className="absolute inset-0 w-full h-full object-cover transition-all duration-500"
                    style={{
                      filter: `brightness(${active ? "0.84" : "0.42"}) contrast(1.06)`,
                    }}
                  />
                  <div
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(4,5,7,0.2) 0%, rgba(4,5,7,0.18) 42%, rgba(4,5,7,0.96) 100%)",
                    }}
                  />
                  <div className="cf-slate-collapsed">
                    <span className="cf-mono text-[11px] text-[#D8BE94]">0{idx + 1}</span>
                    <span className="cf-vertical-title">{m.title}</span>
                    <span className="cf-mono text-[10.5px] text-[#D0CBC0]">{m.year}</span>
                  </div>
                  <div className="cf-slate-expanded">
                    <div className="cf-mono text-[11px] tracking-[0.14em] text-[#D8BE94]">
                      0{idx + 1} &middot; {formatFilmMeta(m)}
                    </div>
                    <h3 className="cf-display mt-2 text-2xl sm:text-[34px] font-bold leading-[1.1]">
                      {m.title}
                    </h3>
                    <p className="mt-2 text-[14.5px] text-[#D0CBC0] max-w-[540px] line-clamp-2">
                      {m.overview}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDossier(m, false);
                        }}
                        className="btn-ivory px-4 py-2 text-xs"
                      >
                        Inspect
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openDossier(m, true);
                        }}
                        className="smoked-glass inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs"
                      >
                        <Play className="w-3 h-3" />
                        <span>Trailer</span>
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleToggleVault(m);
                        }}
                        className="smoked-glass px-4 py-2 rounded-full text-xs text-[#D8BE94]"
                      >
                        {inV ? "Queued" : "+ Queue"}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. ACT IV — 3D SPATIAL GALLERY + 5-STEP WORKFLOW + COMPARISON */}
      <section id="act-gallery" className="cf-section-pad">
        <div className="cf-container">
          <div className="cf-reveal flex flex-wrap items-end justify-between gap-6 mb-10">
            <div className="max-w-[600px]">
              <div className="cf-eyebrow">03 &middot; SPATIAL VISUAL BROWSING</div>
              <h2 className="cf-section-title">
                Browse cinema in{" "}
                <span className="cf-serif italic font-normal text-[#D8BE94]">
                  three dimensions.
                </span>
              </h2>
              <p className="cf-body-copy mt-3">
                CINÉASTE turns static poster grids into tactile spatial exploration. Drag, scrub, or switch between three live 3D viewing modes below.
              </p>
            </div>

            <div ref={galleryTabsRef} className="cf-sliding-tabs smoked-glass no-scrollbar">
              <div ref={galleryIndRef} className="cf-sliding-indicator" />
              {GALLERY_MODE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setGalleryMode(t.id)}
                  className={`cf-sliding-tab-btn ${galleryMode === t.id ? "active" : ""}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div ref={galleryVpRef} className="cf-gallery-viewport cf-reveal">
            <div
              className="pointer-events-none absolute left-1/2 top-[48%] w-[520px] h-[320px] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[110px] opacity-30 transition-colors duration-700"
              style={{
                backgroundColor: `rgba(${(activeGalleryFilm?.rgb || [216, 190, 148]).join(",")}, 0.45)`,
              }}
            />
            <div className="cf-serif italic absolute inset-0 flex items-center justify-center text-[clamp(3.6rem,10vw,9.2rem)] text-[#F5F2EB]/[0.035] whitespace-nowrap pointer-events-none z-[1]">
              {activeGalleryFilm?.title}
            </div>

            <div className="cf-gallery-3d-stage">
              {galleryFilms.map((m, idx) => (
                <div
                  key={getFilmKey(m)}
                  ref={(el) => {
                    gallerySlabElsRef.current[idx] = el;
                  }}
                  onClick={() => {
                    if (idx === galleryIdx) openDossier(m, false);
                    else {
                      galleryTargetRef.current = idx;
                      setGalleryIdx(idx);
                      setScrubberVal(idx * 100);
                    }
                  }}
                  className="cf-gallery-slab"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(m, "poster", isOnline)}
                    alt={m.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                    }}
                    className="w-full h-full object-cover pointer-events-none"
                  />
                  <div
                    className="absolute inset-0 pointer-events-none opacity-40"
                    style={{
                      background:
                        "linear-gradient(135deg, rgba(255,255,255,0.14) 0%, transparent 45%)",
                    }}
                  />
                </div>
              ))}
            </div>

            {activeGalleryFilm && (
              <div className="cf-gallery-hud smoked-glass absolute left-5 right-5 bottom-4 z-10 rounded-[22px] px-4 py-3 flex flex-wrap items-center justify-between gap-3 cursor-default">
                <div className="min-w-[160px]">
                  <div className="cf-display text-[15px] font-semibold">
                    {activeGalleryFilm.title}
                  </div>
                  <div className="cf-mono text-[11px] text-[#D8BE94]">
                    {formatFilmMeta(activeGalleryFilm)} &middot; {activeGalleryFilm.lang}
                  </div>
                </div>

                <div className="flex items-center gap-2.5">
                  <span className="cf-mono text-[10px] text-[#8E897F] tracking-[0.14em]">
                    FOCAL
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={(galleryFilms.length - 1) * 100}
                    value={scrubberVal}
                    aria-label="3D Gallery Focal Scrubber"
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      setScrubberVal(v);
                      galleryTargetRef.current = v / 100;
                      galleryVelRef.current = 0;
                    }}
                    className="cf-scrubber-input"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openDossier(activeGalleryFilm, true)}
                    className="btn-ivory px-3.5 py-1.5 text-xs"
                  >
                    <Play className="w-3 h-3" />
                    <span>Trailer</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openDossier(activeGalleryFilm, false)}
                    className="pill-glass px-3.5 py-1.5 rounded-full text-xs"
                  >
                    Inspect
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleToggleVault(activeGalleryFilm)}
                    className="pill-glass px-3.5 py-1.5 rounded-full text-xs text-[#D8BE94]"
                  >
                    {activeGalleryInVault ? "Queued" : "+ Queue"}
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5-Step Editorial Workflow Timeline */}
          <div className="cf-reveal mt-24">
            <div className="mb-9">
              <div className="cf-eyebrow">04 &middot; THE CINÉASTE WORKFLOW</div>
              <h2 className="cf-section-title">
                From first discovery to{" "}
                <span className="cf-serif italic font-normal text-[#D8BE94]">
                  lifetime archive.
                </span>
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {[
                { num: "01", title: "Discover", icon: Compass, copy: "Find standout films via Realms, ⌘K Command Search, Voice, or Taste matches." },
                { num: "02", title: "Save", icon: Bookmark, copy: "Queue movies & series into your prioritized Watchlist with a single click." },
                { num: "03", title: "Curate", icon: Layers, copy: "Organize films into thematic vaults by mood, director, or cinema movement." },
                { num: "04", title: "Log & Rate", icon: Star, copy: "Record your personal score, screening date, and spoiler-safe reflections." },
                { num: "05", title: "Remember", icon: Clock, copy: "Watch your Taste DNA, Projectionist's Four, and Collections evolve over time." },
              ].map((s) => {
                const Icon = s.icon;
                return (
                  <div
                    key={s.num}
                    className="rounded-[22px] p-6 bg-[#0A0B0F] hover:bg-[#11131A] hover:-translate-y-1 transition-all duration-300"
                  >
                    <div className="flex items-center justify-between">
                      <span className="cf-serif italic text-[36px] leading-none text-[#D8BE94]">
                        {s.num}
                      </span>
                      <Icon className="w-4 h-4 text-[#D8BE94]" />
                    </div>
                    <h3 className="cf-display mt-3.5 text-base font-semibold">{s.title}</h3>
                    <p className="mt-2 text-sm text-[#D0CBC0] leading-[1.62]">{s.copy}</p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Borderless Comparison Ledger */}
          <div className="cf-reveal mt-24">
            <div className="mb-8">
              <div className="cf-eyebrow">05 &middot; WHY CINÉASTE</div>
              <h2 className="cf-section-title">
                Built for cinema,{" "}
                <span className="cf-serif italic font-normal text-[#D8BE94]">
                  not ad impressions.
                </span>
              </h2>
            </div>

            <div className="rounded-[26px] overflow-hidden bg-[#0A0B0F] shadow-[0_24px_64px_rgba(0,0,0,0.68)]">
              <div className="cf-comp-row cf-comp-header bg-[#181B24] cf-mono text-[11px] tracking-[0.16em] text-[#8E897F]">
                <div>CAPABILITY</div>
                <div>GENERIC TRACKERS</div>
                <div>SPREADSHEETS &amp; NOTES</div>
                <div className="text-[#D8BE94]">CINÉASTE</div>
              </div>
              {[
                ["Interface & Focus", "Banner ads & cluttered feeds", "Plain text with no artwork", "Pure obsidian darkroom, zero ads"],
                ["Indian & World Cinema", "Buried behind Western charts", "Manual entry & zero discovery", "Dedicated Tamil, Malayalam, Hindi & Auteur realms"],
                ["Discovery Speed", "Slow paginated grids", "No trailers or cast links", "Live ⌘K command search, Voice & 3D browsing"],
                ["Data Ownership", "Paywalled exports", "Local files only, no sync", "Instant JSON/CSV export & transparent INR Pro"],
              ].map(([cap, gen, note, ours]) => (
                <div key={cap} className="cf-comp-row">
                  <div className="cf-display font-semibold text-[14.5px]">{cap}</div>
                  <div className="text-[13.5px] text-[#8E897F] flex items-center gap-2">
                    <Minus className="w-3.5 h-3.5 shrink-0" />
                    <span>{gen}</span>
                  </div>
                  <div className="text-[13.5px] text-[#8E897F] flex items-center gap-2">
                    <Minus className="w-3.5 h-3.5 shrink-0" />
                    <span>{note}</span>
                  </div>
                  <div className="text-sm text-[#F5F2EB] font-medium flex items-center gap-2">
                    <Check className="w-3.5 h-3.5 text-[#D8BE94] shrink-0" />
                    <span>{ours}</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 5. ACT V — 3D HOLOGRAPHIC FOUNDING PASS & MEMBERSHIP */}
      <section id="act-pass" className="cf-section-pad">
        <div className="cf-container">
          <div className="cf-reveal max-w-[680px] mb-11">
            <div className="cf-eyebrow">06 &middot; FREE FOUNDING ACCESS</div>
            <h2 className="cf-section-title">
              Claim your personal{" "}
              <span className="cf-serif italic font-normal text-[#D8BE94]">
                Cinéaste Founding Pass.
              </span>
            </h2>
            <p className="cf-body-copy mt-3.5">
              Personalize your metallic Founding Pass below, download it as a high-resolution 1200×740 PNG, and start your archive for free — no credit card required.
            </p>
          </div>

          <div className="cf-pass-grid cf-reveal">
            <div className="flex flex-col gap-6">
              <div className="w-full max-w-[540px] mx-auto" style={{ perspective: "1300px" }}>
                <div
                  ref={passCardRef}
                  className="relative aspect-[1.62/1] w-full rounded-[26px] overflow-hidden p-5 sm:p-8 flex flex-col justify-between select-none cursor-grab shadow-[0_44px_100px_-20px_rgba(0,0,0,0.96)]"
                  style={{ background: activeFinish.bg, transformStyle: "preserve-3d" }}
                >
                  <div className="absolute inset-3 rounded-[18px] overflow-hidden pointer-events-none">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getFilmImageUrl(passFilm, "backdrop", isOnline, false)}
                      alt=""
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(passFilm.title, passFilm.year, "backdrop", false);
                      }}
                      className="w-full h-full object-cover opacity-55 scale-[1.04]"
                    />
                    <div
                      className="absolute inset-0"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(4,5,7,0.76) 0%, rgba(4,5,7,0.28) 50%, rgba(4,5,7,0.92) 100%)",
                      }}
                    />
                  </div>
                  <div
                    ref={passFoilRef}
                    className="absolute inset-0 pointer-events-none opacity-70"
                    style={{ mixBlendMode: "screen" }}
                  />

                  <div className="relative z-10 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2 h-2 rounded-full"
                        style={{
                          background: activeFinish.accent,
                          boxShadow: `0 0 10px ${activeFinish.accent}`,
                        }}
                      />
                      <span className="cf-display text-[11.5px] font-bold tracking-[0.26em]">
                        CINÉASTE
                      </span>
                    </div>
                    <span
                      className="cf-mono text-[11px] tracking-[0.16em]"
                      style={{ color: activeFinish.accent }}
                    >
                      FOUNDING NO. 0042
                    </span>
                  </div>

                  <div className="relative z-10 my-auto">
                    <div className="cf-display text-[clamp(1.75rem,3vw,2.35rem)] font-bold tracking-[-0.02em] leading-[1.1]">
                      {passName || "Your Name"}
                    </div>
                    <div className="cf-mono mt-1 text-xs text-[#F5F2EB]/75">
                      {passHandle || "@cineaste"}
                    </div>
                  </div>

                  <div className="relative z-10 flex items-center justify-between gap-3">
                    <span
                      className="cf-mono px-3 py-1 rounded-full bg-white/10 text-[10.5px] tracking-[0.14em]"
                      style={{ color: activeFinish.accent }}
                    >
                      {vaultKeys.size} TITLES IN VAULT
                    </span>
                    <span className="cf-mono text-[10px] tracking-[0.16em] text-[#F5F2EB]/75 uppercase truncate">
                      {passFilm.title}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="tonal-surface rounded-[22px] p-5 flex flex-col gap-3">
                  <div className="flex items-baseline justify-between">
                    <span className="cf-display text-[15px] font-semibold">Free Forever</span>
                    <span className="cf-mono text-xs text-[#D8BE94]">₹0</span>
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[#D0CBC0]">
                    <li className="flex items-center gap-2"><Check className="w-3 h-3 text-[#D8BE94]" />Unlimited Watchlist &amp; Diary</li>
                    <li className="flex items-center gap-2"><Check className="w-3 h-3 text-[#D8BE94]" />Live TMDB Discovery &amp; Trailers</li>
                    <li className="flex items-center gap-2"><Check className="w-3 h-3 text-[#D8BE94]" />Up to 3 Custom Collections</li>
                  </ul>
                </div>

                <div className="tonal-base rounded-[22px] p-5 flex flex-col gap-3">
                  <div className="flex items-baseline justify-between">
                    <span className="cf-display text-[15px] font-semibold">CINÉASTE Pro</span>
                    <span className="cf-mono text-xs text-[#D8BE94]">₹299/mo</span>
                  </div>
                  <ul className="space-y-1.5 text-[13px] text-[#D0CBC0]">
                    <li className="flex items-center gap-2"><Check className="w-3 h-3 text-[#D8BE94]" />Unlimited Collections &amp; Vaults</li>
                    <li className="flex items-center gap-2"><Check className="w-3 h-3 text-[#D8BE94]" />AI Discovery &amp; Deep Taste DNA</li>
                    <li className="flex items-center gap-2"><Check className="w-3 h-3 text-[#D8BE94]" />Full JSON / CSV Export &amp; GST</li>
                  </ul>
                </div>
              </div>
            </div>

            <div className="tonal-surface rounded-[26px] p-7 flex flex-col gap-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="cf-pass-name" className="cf-mono block text-[11px] tracking-[0.14em] text-[#8E897F] mb-1.5">
                    YOUR NAME
                  </label>
                  <input
                    id="cf-pass-name"
                    type="text"
                    maxLength={22}
                    value={passName}
                    onChange={(e) => setPassName(e.target.value)}
                    className="cf-console-input"
                  />
                </div>
                <div>
                  <label htmlFor="cf-pass-handle" className="cf-mono block text-[11px] tracking-[0.14em] text-[#8E897F] mb-1.5">
                    @HANDLE
                  </label>
                  <input
                    id="cf-pass-handle"
                    type="text"
                    maxLength={20}
                    value={passHandle}
                    onChange={(e) => {
                      let v = e.target.value.trim();
                      if (v && !v.startsWith("@")) v = `@${v}`;
                      setPassHandle(v);
                    }}
                    className="cf-console-input cf-mono"
                  />
                </div>
              </div>

              <div>
                <div className="cf-mono text-[11px] tracking-[0.14em] text-[#8E897F] mb-2">
                  METALLIC FINISH
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["gold", "platinum", "crimson"] as const).map((id) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setPassFinish(id)}
                      className={
                        passFinish === id
                          ? "btn-ivory py-2.5 px-2 text-xs"
                          : "pill-glass py-2.5 px-2 rounded-full text-xs text-[#D0CBC0]"
                      }
                    >
                      {FINISHES[id].label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="cf-mono text-[11px] tracking-[0.14em] text-[#8E897F] mb-2">
                  EMBEDDED FILM FRAME (LIVE TMDB)
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {SWATCH_KEYS.map((k) => {
                    const m = filmMap.get(k);
                    if (!m) return null;
                    const act = k === passScene;
                    return (
                      <button
                        key={k}
                        type="button"
                        title={m.title}
                        onClick={() => setPassScene(k)}
                        className={`aspect-video rounded-[12px] overflow-hidden bg-[#0A0B0F] transition-all ${
                          act ? "opacity-100 scale-105 shadow-[0_10px_24px_rgba(0,0,0,0.8)]" : "opacity-50 hover:opacity-85"
                        }`}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getFilmImageUrl(m, "backdrop", isOnline, false)}
                          alt={m.title}
                          onError={(e) => {
                            e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "backdrop", false);
                          }}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? router.push("/dashboard") : openAuth("signup"))}
                  className="btn-ivory flex-1 py-3 px-5 text-[13px]"
                >
                  <span>Claim Founding Account</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={downloadPassPng}
                  className="pill-glass inline-flex items-center gap-2 py-3 px-4 rounded-full text-[13px] font-medium"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Pass PNG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="cf-container relative z-[2] pt-8 pb-14 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="cf-display text-[12.5px] font-bold tracking-[0.24em] text-[#F5F2EB]">
              CINÉASTE
            </div>
            <div className="text-[13.5px] text-[#D0CBC0] mt-1">
              Your Personal Cinema Discovery &amp; Archive Platform.
            </div>
          </div>
          <div className="flex flex-wrap gap-5 text-[13px] text-[#D0CBC0]">
            {NAV_SECTIONS.map((s) => (
              <a key={s.id} href={`#${s.id}`} className="hover:text-[#F5F2EB]">
                {s.label}
              </a>
            ))}
            <Link href="/legal/privacy" className="hover:text-[#F5F2EB]">
              Privacy
            </Link>
            <Link href="/legal/terms" className="hover:text-[#F5F2EB]">
              Terms
            </Link>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-3 text-xs text-[#8E897F]">
          <span>
            Film metadata &amp; artwork powered by the TMDB v3 API. Not endorsed or certified by TMDB.
          </span>
          <span>&copy; 2026 CINÉASTE. All rights reserved.</span>
        </div>
      </footer>

      {/* OVERLAYS */}
      <CommandSearchModal
        open={cmdOpen}
        isOnline={isOnline}
        catalog={catalog}
        vaultKeys={vaultKeys}
        onClose={() => setCmdOpen(false)}
        onToggleVault={(m) => void handleToggleVault(m)}
        onInspect={(m) => openDossier(m, false)}
        onRegisterFilm={registerFilm}
        onToast={showToast}
      />

      <DossierModal
        film={dossierFilm}
        autoTrailer={dossierAutoTrailer}
        isOnline={isOnline}
        inVault={dossierFilm ? vaultKeys.has(getFilmKey(dossierFilm)) : false}
        inFavorites={dossierFilm ? favKeys.has(getFilmKey(dossierFilm)) : false}
        starRating={dossierFilm ? starRatings[getFilmKey(dossierFilm)] || 0 : 0}
        onClose={() => setDossierFilm(null)}
        onToggleVault={(m) => void handleToggleVault(m)}
        onToggleFavorite={(m) => void handleToggleFavorite(m)}
        onRate={handleRateFilm}
        onInspectSimilar={(m) => openDossier(m, false)}
        onRegisterFilm={registerFilm}
      />

      <VaultDrawer
        open={vaultOpen}
        isOnline={isOnline}
        tab={vaultTab}
        items={drawerItems}
        watchlistCount={vaultKeys.size}
        watchedCount={watchedKeys.size}
        onTabChange={setVaultTab}
        onClose={() => setVaultOpen(false)}
        onInspect={(m) => openDossier(m, false)}
        onMarkWatched={(m) => void handleMarkWatched(m)}
        onRemove={(m) => {
          const k = getFilmKey(m);
          if (vaultTab === "watchlist") void handleToggleVault(m);
          else if (vaultTab === "favorites") void handleToggleFavorite(m);
          else {
            void library.updateStatus(m.id, "want", undefined, m.media_type);
            showToast(`Removed "${m.title}" from Diary`);
          }
          void k;
        }}
      />

      <AuthModal
        isOpen={authOpen}
        defaultMode={authMode}
        onClose={() => setAuthOpen(false)}
      />

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="smoked-glass-strong fixed bottom-6 left-1/2 -translate-x-1/2 z-[130] rounded-full px-5 py-2.5 text-[13px] font-medium text-[#F5F2EB] whitespace-nowrap"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
