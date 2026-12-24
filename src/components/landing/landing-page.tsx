"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  Film,
  Play,
  Search,
  Shield,
  User,
} from "lucide-react";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { getCompositeKey, getMediaType } from "@/lib/media-identity";
import { isWatchedStatus, isUnwatchedStatus } from "@/lib/status-utils";
import { AuthModal } from "@/components/auth/auth-modal";
import type { LandingCatalogBundle } from "@/lib/landing-catalog";
import {
  DESK_KEYS,
  DNA_ARCHETYPES,
  DNA_AXES,
  DNA_CHIP_KEYS,
  FINISHES,
  GALLERY_KEYS,
  GALLERY_MODE_TABS,
  HERO_KEYS,
  JOURNEY_STEPS,
  LANDING_RATINGS_KEY,
  PASS_PREFS_KEY,
  REALM_TABS,
  SWATCH_KEYS,
  VAULT_DEFS,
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
  type StudioTab,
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
  { id: "act-features", label: "Studio" },
  { id: "act-slates", label: "Realms" },
  { id: "act-gallery", label: "Gallery" },
  { id: "act-pass", label: "Founding Pass" },
];

const DEFAULT_DESK_SCORES: Record<string, number> = {
  "movie:693134": 9.2,
  "movie:410331": 9.6,
  "tv:95396": 9.4,
  "movie:496243": 9.8,
};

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

  // Curated 30-title catalog + SSR bundle + localStorage v3 cache + live IMDb hydration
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

  // Apply cached artwork/IMDb right after mount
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

  // Hydrate missing art via /api/tmdb & verified IMDb ratings via /api/ratings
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

      const missing = merged.filter((m) => !m.poster_path || !m.backdrop_path);
      for (let i = 0; i < missing.length && !cancelled; i += 4) {
        const slice = missing.slice(i, i + 4);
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
        if (!cancelled) setCatalog(merged.map((x) => ({ ...x })));
      }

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
  const [vaultTab, setVaultTab] = React.useState<"watchlist" | "watched" | "favorites">(
    "watchlist"
  );
  const [dossierFilm, setDossierFilm] = React.useState<FlagshipFilm | null>(null);
  const [dossierAutoTrailer, setDossierAutoTrailer] = React.useState(false);
  const [toast, setToast] = React.useState<string | null>(null);
  const toastTimerRef = React.useRef<number | null>(null);

  const showToast = React.useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  }, []);

  // Real library-backed Watchlist / Watched / Favorites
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
        showToast(`Removed "${film.title}" from Vault`);
      } else {
        await library.addToWatchlist(libMovie);
        showToast(`Saved "${film.title}" to Vault`);
      }
    },
    [library, vaultKeys, showToast]
  );

  const handleSaveVaultShelf = React.useCallback(
    async (keys: readonly string[]) => {
      let added = 0;
      for (const k of keys) {
        const f = filmMap.get(k);
        if (!f || vaultKeys.has(k)) continue;
        await library.addToWatchlist(toLibraryMovie(f));
        added += 1;
      }
      showToast(
        added > 0
          ? `Added ${added} film${added === 1 ? "" : "s"} to My Vault`
          : "All films in this vault are already saved"
      );
    },
    [filmMap, vaultKeys, library, showToast]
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

  const openDossier = React.useCallback(
    (film: FlagshipFilm, autoTrailer = false) => {
      registerFilm(film);
      setDossierAutoTrailer(autoTrailer);
      setDossierFilm(film);
    },
    [registerFilm]
  );

  // Volumetric ambient canvas
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const targetTintRef = React.useRef<[number, number, number]>([56, 189, 248]);
  const curTintRef = React.useRef<[number, number, number]>([56, 189, 248]);

  React.useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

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

    const motes = Array.from({ length: 28 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.7 + Math.random() * 1.4,
      vy: 0.00008 + Math.random() * 0.00018,
      a: 0.08 + Math.random() * 0.22,
    }));

    let raf = 0;
    const loop = (t: number) => {
      for (let i = 0; i < 3; i += 1) {
        curTintRef.current[i] += (targetTintRef.current[i] - curTintRef.current[i]) * 0.025;
      }
      const [r, g, b] = curTintRef.current.map((v) => Math.round(v));
      ctx.clearRect(0, 0, w, h);

      const gx = w * (0.72 + Math.sin(t * 0.0002) * 0.06);
      const gy = h * 0.18;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, Math.max(w, h) * 0.56);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0.13)`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.03)`);
      grad.addColorStop(1, "rgba(5, 6, 8, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      for (const m of motes) {
        m.y -= m.vy;
        if (m.y < -0.02) m.y = 1.02;
        ctx.beginPath();
        ctx.arc(m.x * w, m.y * h, m.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(220, 232, 245, ${m.a})`;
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

  // Scroll filament + nav spy + hero parallax + reveal observer
  const [activeNav, setActiveNav] = React.useState("act-premiere");
  const filamentRef = React.useRef<HTMLDivElement | null>(null);
  const heroScrollWrapRef = React.useRef<HTMLDivElement | null>(null);
  const galleryTargetRef = React.useRef(0);

  React.useEffect(() => {
    let lastScrollY = window.scrollY;
    const onScroll = () => {
      const sy = window.scrollY;
      const max = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      if (filamentRef.current) {
        filamentRef.current.style.width = `${(sy / max) * 100}%`;
      }

      if (heroScrollWrapRef.current && sy < window.innerHeight) {
        const p = Math.min(1, sy / window.innerHeight);
        heroScrollWrapRef.current.style.transform = `translate3d(0, ${(p * 24).toFixed(1)}px, 0)`;
        heroScrollWrapRef.current.style.opacity = String(
          Math.max(0.28, 1 - p * 0.62).toFixed(3)
        );
      }

      const galEl = document.getElementById("act-gallery");
      if (galEl) {
        const gr = galEl.getBoundingClientRect();
        if (gr.top < window.innerHeight * 0.8 && gr.bottom > window.innerHeight * 0.2) {
          galleryTargetRef.current += (sy - lastScrollY) * 0.0018;
        }
      }
      lastScrollY = sy;

      let cur = NAV_SECTIONS[0].id;
      for (const sec of NAV_SECTIONS) {
        const el = document.getElementById(sec.id);
        if (el && sy >= el.offsetTop - 260) cur = sec.id;
      }
      setActiveNav(cur);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    const io = new IntersectionObserver(
      (ents) => {
        for (const e of ents) {
          if (e.isIntersecting) e.target.classList.add("in-view");
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -24px 0px" }
    );
    document
      .querySelectorAll(".cineaste-flagship .cf-reveal, .cineaste-flagship .cf-reveal-scale")
      .forEach((el) => io.observe(el));

    return () => {
      window.removeEventListener("scroll", onScroll);
      io.disconnect();
    };
  }, []);

  // ACT I — 3D Spring Premiere Stage
  const [heroIdx, setHeroIdx] = React.useState(0);
  const [heroBgToggle, setHeroBgToggle] = React.useState(false);
  const [heroBgA, setHeroBgA] = React.useState("");
  const [heroBgB, setHeroBgB] = React.useState("");

  const heroStageRef = React.useRef<HTMLDivElement | null>(null);
  const heroCardElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const heroHaloElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const heroSheenElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const heroProgressRef = React.useRef<HTMLDivElement | null>(null);
  const heroTargetPosRef = React.useRef(0);
  const heroCurPosRef = React.useRef(0);
  const heroPausedRef = React.useRef(false);
  const heroTimerRef = React.useRef(0);
  const heroMouseRef = React.useRef({ x: 0, y: 0 });
  const heroIdxRef = React.useRef(0);
  heroIdxRef.current = heroIdx;

  const heroFilms = React.useMemo(
    () => HERO_KEYS.map((k) => filmMap.get(k)).filter((x): x is FlagshipFilm => Boolean(x)),
    [filmMap]
  );
  const activeHero = heroFilms[heroIdx] || heroFilms[0];

  React.useEffect(() => {
    if (!activeHero) return;
    targetTintRef.current = activeHero.tint;
    const url = getFilmImageUrl(activeHero, "backdrop", isOnline, false);
    setHeroBgToggle((prev) => {
      const next = !prev;
      if (next) setHeroBgA(url);
      else setHeroBgB(url);
      return next;
    });
  }, [activeHero, isOnline]);

  React.useEffect(() => {
    const stage = heroStageRef.current;
    if (!stage) return;
    let dragging = false;
    let startX = 0;
    let startTarget = 0;
    let lastTime = performance.now();
    let raf = 0;
    const n = heroFilms.length || 1;

    const onDown = (e: PointerEvent) => {
      dragging = true;
      startX = e.clientX;
      startTarget = heroTargetPosRef.current;
      heroPausedRef.current = true;
    };
    const onMove = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect();
      if (
        e.clientY >= r.top &&
        e.clientY <= r.bottom &&
        e.clientX >= r.left &&
        e.clientX <= r.right
      ) {
        heroMouseRef.current = {
          x: ((e.clientX - r.left) / Math.max(1, r.width) - 0.5) * 2,
          y: ((e.clientY - r.top) / Math.max(1, r.height) - 0.5) * 2,
        };
      }
      if (!dragging) return;
      heroTargetPosRef.current = startTarget - (e.clientX - startX) / 180;
      const snapped = ((Math.round(heroTargetPosRef.current) % n) + n) % n;
      if (snapped !== heroIdxRef.current) setHeroIdx(snapped);
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      heroTargetPosRef.current = Math.round(heroTargetPosRef.current);
      const snapped = ((Math.round(heroTargetPosRef.current) % n) + n) % n;
      setHeroIdx(snapped);
      heroPausedRef.current = false;
      heroTimerRef.current = 0;
    };
    const onEnter = () => {
      heroPausedRef.current = true;
    };
    const onLeave = () => {
      heroPausedRef.current = false;
      heroMouseRef.current = { x: 0, y: 0 };
    };

    stage.addEventListener("pointerdown", onDown);
    stage.addEventListener("mouseenter", onEnter);
    stage.addEventListener("mouseleave", onLeave);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);

    const tick = (now: number) => {
      const dt = Math.min(50, now - lastTime);
      lastTime = now;

      if (!heroPausedRef.current && !dragging) {
        heroTimerRef.current += dt;
        if (heroProgressRef.current) {
          heroProgressRef.current.style.width = `${Math.min(
            100,
            (heroTimerRef.current / 6500) * 100
          ).toFixed(1)}%`;
        }
        if (heroTimerRef.current >= 6500) {
          heroTimerRef.current = 0;
          heroTargetPosRef.current = Math.round(heroTargetPosRef.current) + 1;
          setHeroIdx(((Math.round(heroTargetPosRef.current) % n) + n) % n);
        }
      }

      heroCurPosRef.current += (heroTargetPosRef.current - heroCurPosRef.current) * 0.1;
      const scrollZ = Math.min(85, window.scrollY * 0.15);
      const stageW = stage.clientWidth || 560;
      const cardStep =
        window.innerWidth < 640 ? 96 : Math.min(134, Math.max(96, stageW * 0.195));

      for (let idx = 0; idx < n; idx++) {
        const el = heroCardElsRef.current[idx];
        if (!el) continue;
        let diff = idx - heroCurPosRef.current;
        while (diff > n / 2) diff -= n;
        while (diff < -n / 2) diff += n;
        const absD = Math.abs(diff);
        const isCenter = absD < 0.45;

        const tx = diff * cardStep;
        const tz = (isCenter ? 95 - absD * 120 : -55 - absD * 58) - scrollZ;
        const ry = isCenter
          ? heroMouseRef.current.x * 10 - diff * 24
          : -Math.sign(diff) * Math.min(46, 24 + absD * 10);
        const rx = isCenter ? -heroMouseRef.current.y * 7 : 0;
        const sc = Math.max(0.68, 1.02 - absD * 0.13);
        const op = Math.max(0, 1 - absD * 0.3);
        const blur = isCenter ? 0 : Math.min(3, (absD - 0.45) * 1.25);

        el.style.transform = `translate3d(${tx.toFixed(1)}px, 0px, ${tz.toFixed(1)}px) rotateY(${ry.toFixed(1)}deg) rotateX(${rx.toFixed(1)}deg) scale(${sc.toFixed(3)})`;
        el.style.zIndex = String(Math.round(50 - absD * 10));
        el.style.opacity = op.toFixed(2);
        el.style.filter = blur > 0.1 ? `blur(${blur.toFixed(1)}px)` : "none";

        const halo = heroHaloElsRef.current[idx];
        if (halo) halo.style.opacity = isCenter ? "0.62" : "0";
        const sheen = heroSheenElsRef.current[idx];
        if (sheen) {
          sheen.style.opacity = isCenter ? "1" : "0";
          if (isCenter) {
            const sx = Math.round((heroMouseRef.current.x * 0.5 + 0.5) * 100);
            const sy = Math.round((heroMouseRef.current.y * 0.5 + 0.5) * 100);
            sheen.style.background = `radial-gradient(circle 190px at ${sx}% ${sy}%, rgba(255,255,255,0.20), transparent 72%)`;
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(raf);
      stage.removeEventListener("pointerdown", onDown);
      stage.removeEventListener("mouseenter", onEnter);
      stage.removeEventListener("mouseleave", onLeave);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
  }, [heroFilms.length]);

  const stepHero = React.useCallback(
    (dir: number) => {
      const n = heroFilms.length || 1;
      heroTargetPosRef.current = Math.round(heroTargetPosRef.current) + dir;
      heroTimerRef.current = 0;
      setHeroIdx(((Math.round(heroTargetPosRef.current) % n) + n) % n);
    },
    [heroFilms.length]
  );

  // Sliding tab indicator helper
  const syncIndicator = React.useCallback(
    (wrap: HTMLDivElement | null, ind: HTMLDivElement | null) => {
      const active = wrap?.querySelector<HTMLButtonElement>(".sliding-tab-btn.active");
      if (!wrap || !ind || !active) return;
      ind.style.width = `${active.offsetWidth}px`;
      ind.style.transform = `translateX(${active.offsetLeft - 4}px)`;
    },
    []
  );

  // ACT II — Live Cinema OS Studio (Screening Desk, Taste DNA Radar, 3D Vaults)
  const [studioTab, setStudioTab] = React.useState<StudioTab>("queue");
  const studioTabsRef = React.useRef<HTMLDivElement | null>(null);
  const studioIndRef = React.useRef<HTMLDivElement | null>(null);

  const [deskActiveKey, setDeskActiveKey] = React.useState("movie:693134");
  const [deskLogged, setDeskLogged] = React.useState<Set<string>>(
    () => new Set(["movie:410331"])
  );
  const [deskScores, setDeskScores] = React.useState<Record<string, number>>(
    DEFAULT_DESK_SCORES
  );

  const deskFilms = React.useMemo(
    () => DESK_KEYS.map((k) => filmMap.get(k)).filter((x): x is FlagshipFilm => Boolean(x)),
    [filmMap]
  );
  const activeDeskFilm = filmMap.get(deskActiveKey) || deskFilms[0];
  const activeDeskDone = activeDeskFilm ? deskLogged.has(getFilmKey(activeDeskFilm)) : false;
  const activeDeskScore = activeDeskFilm
    ? (deskScores[getFilmKey(activeDeskFilm)] ?? 9.0)
    : 9.0;

  // DNA Radar state
  const [dnaSelected, setDnaSelected] = React.useState<Set<string>>(
    () => new Set(["movie:693134", "movie:410331", "movie:496243", "tv:95396"])
  );
  const dnaCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const dnaCurRef = React.useRef<number[]>([65, 72, 60, 82, 80, 85]);
  const dnaTargetRef = React.useRef<number[]>([65, 72, 60, 82, 80, 85]);

  const dnaStats = React.useMemo(() => {
    const picked = Array.from(dnaSelected)
      .map((k) => filmMap.get(k))
      .filter((x): x is FlagshipFilm => Boolean(x));
    if (picked.length === 0) {
      return {
        target: [30, 30, 30, 30, 30, 30],
        archetype: "Blank Slate",
        meanLabel: "—",
        meanCaption: "SELECT FILMS",
      };
    }
    const sums = [0, 0, 0, 0, 0, 0];
    let imdbSum = 0;
    let imdbCount = 0;
    for (const f of picked) {
      f.dna.forEach((v, i) => {
        sums[i] += v;
      });
      if (typeof f.imdb_rating === "number" && f.imdb_rating > 0) {
        imdbSum += f.imdb_rating;
        imdbCount += 1;
      }
    }
    const target = sums.map((s) =>
      Math.min(98, Math.max(24, Math.round(s / picked.length)))
    );
    const maxVal = Math.max(...target);
    const maxIdx = target.indexOf(maxVal);
    return {
      target,
      archetype: DNA_ARCHETYPES[maxIdx] || "Cinema Auteurist",
      meanLabel: imdbCount > 0 ? `${(imdbSum / imdbCount).toFixed(1)} / 10` : `${maxVal}%`,
      meanCaption: imdbCount > 0 ? "VERIFIED IMDB MEAN" : "PEAK AFFINITY",
    };
  }, [dnaSelected, filmMap]);

  React.useEffect(() => {
    dnaTargetRef.current = dnaStats.target;
  }, [dnaStats.target]);

  React.useEffect(() => {
    if (studioTab !== "dna") return;
    const canvas = dnaCanvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;

    let raf = 0;
    const render = (t: number) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const targetW = Math.round(rect.width * dpr);
        const targetH = Math.round(rect.height * dpr);
        if (canvas.width !== targetW || canvas.height !== targetH) {
          canvas.width = targetW;
          canvas.height = targetH;
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const w = rect.width;
        const h = rect.height;
        const cx = w * 0.5;
        const cy = h * 0.52;
        const maxR = Math.min(w, h) * 0.33;
        ctx.clearRect(0, 0, w, h);

        for (let i = 0; i < 6; i += 1) {
          dnaCurRef.current[i] +=
            (dnaTargetRef.current[i] - dnaCurRef.current[i]) * 0.08;
        }

        [0.33, 0.66, 1].forEach((frac) => {
          ctx.beginPath();
          for (let i = 0; i <= 6; i += 1) {
            const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
            const x = cx + Math.cos(a) * maxR * frac;
            const y = cy + Math.sin(a) * maxR * frac;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = "rgba(255, 255, 255, 0.07)";
          ctx.lineWidth = 1;
          ctx.stroke();
        });

        ctx.font = '500 10.5px "JetBrains Mono", monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a) * maxR, cy + Math.sin(a) * maxR);
          ctx.strokeStyle = "rgba(255, 255, 255, 0.06)";
          ctx.stroke();

          const lx = cx + Math.cos(a) * (maxR + 26);
          const ly = cy + Math.sin(a) * (maxR + 18);
          ctx.fillStyle = "#9CA7BB";
          ctx.fillText(DNA_AXES[i].toUpperCase(), lx, ly);
        }

        const pulse = 1 + Math.sin(t * 0.002) * 0.015;
        const pts: { x: number; y: number }[] = [];
        ctx.beginPath();
        for (let i = 0; i < 6; i += 1) {
          const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
          const val = (dnaCurRef.current[i] / 100) * maxR * pulse;
          const x = cx + Math.cos(a) * val;
          const y = cy + Math.sin(a) * val;
          pts.push({ x, y });
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        const pGrad = ctx.createLinearGradient(cx - maxR, cy - maxR, cx + maxR, cy + maxR);
        pGrad.addColorStop(0, "rgba(56, 189, 248, 0.28)");
        pGrad.addColorStop(1, "rgba(52, 211, 153, 0.32)");
        ctx.fillStyle = pGrad;
        ctx.fill();
        ctx.strokeStyle = "#34D399";
        ctx.lineWidth = 2;
        ctx.stroke();

        for (const p of pts) {
          ctx.beginPath();
          ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
          ctx.fillStyle = "#F6F8FC";
          ctx.fill();
          ctx.beginPath();
          ctx.arc(p.x, p.y, 8, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(52, 211, 153, 0.25)";
          ctx.fill();
        }
      }
      raf = window.requestAnimationFrame(render);
    };
    raf = window.requestAnimationFrame(render);
    return () => window.cancelAnimationFrame(raf);
  }, [studioTab]);

  // ACT III — Five Curated Realms (Expanding Widescreen Blades)
  const [realm, setRealm] = React.useState<RealmId>("blockbusters");
  const [expandedSlate, setExpandedSlate] = React.useState(0);
  const realmTabsRef = React.useRef<HTMLDivElement | null>(null);
  const realmIndRef = React.useRef<HTMLDivElement | null>(null);

  const realmFilms = React.useMemo(
    () => catalog.filter((f) => f.realm === realm).slice(0, 6),
    [catalog, realm]
  );

  // ACT IV — 3D Spatial Gallery + Interactive 35mm Screening Journey Reel
  const [galleryMode, setGalleryMode] = React.useState<GalleryMode>("carousel");
  const [galleryIdx, setGalleryIdx] = React.useState(0);
  const galleryTabsRef = React.useRef<HTMLDivElement | null>(null);
  const galleryIndRef = React.useRef<HTMLDivElement | null>(null);
  const galleryVpRef = React.useRef<HTMLDivElement | null>(null);
  const gallerySlabElsRef = React.useRef<Array<HTMLDivElement | null>>([]);
  const galleryCurRef = React.useRef(0);
  const galleryModeRef = React.useRef<GalleryMode>("carousel");
  galleryModeRef.current = galleryMode;
  const galleryIdxRef = React.useRef(0);
  galleryIdxRef.current = galleryIdx;

  const galleryFilms = React.useMemo(
    () =>
      GALLERY_KEYS.map((k) => filmMap.get(k)).filter((x): x is FlagshipFilm => Boolean(x)),
    [filmMap]
  );
  const activeGalleryFilm = galleryFilms[galleryIdx] || galleryFilms[0];

  React.useEffect(() => {
    const vp = galleryVpRef.current;
    if (!vp) return;
    const n = galleryFilms.length || 12;
    let dragging = false;
    let startX = 0;
    let startTarget = 0;
    let raf = 0;

    const onDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement)?.closest?.("button")) return;
      dragging = true;
      startX = e.clientX;
      startTarget = galleryTargetRef.current;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      galleryTargetRef.current = startTarget - (e.clientX - startX) / 160;
      const norm = ((Math.round(galleryTargetRef.current) % n) + n) % n;
      if (norm !== galleryIdxRef.current) setGalleryIdx(norm);
    };
    const onUp = () => {
      if (!dragging) return;
      dragging = false;
      galleryTargetRef.current = Math.round(galleryTargetRef.current);
      setGalleryIdx(((Math.round(galleryTargetRef.current) % n) + n) % n);
    };

    vp.addEventListener("pointerdown", onDown);
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);

    const tick = (time: number) => {
      galleryCurRef.current += (galleryTargetRef.current - galleryCurRef.current) * 0.09;
      const vw = vp.clientWidth || 1000;
      const radius = Math.min(430, Math.max(240, vw * 0.36));

      for (let idx = 0; idx < n; idx++) {
        const el = gallerySlabElsRef.current[idx];
        if (!el) continue;
        let diff = idx - galleryCurRef.current;
        while (diff > n / 2) diff -= n;
        while (diff < -n / 2) diff += n;
        const absD = Math.abs(diff);

        if (galleryModeRef.current === "carousel") {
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
        } else if (galleryModeRef.current === "corridor") {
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

  const [journeyIdx, setJourneyIdx] = React.useState(0);
  const activeJourney = JOURNEY_STEPS[journeyIdx] || JOURNEY_STEPS[0];
  const activeJourneyFilm = filmMap.get(activeJourney.filmKey) || catalog[0];

  // Sync sliding tab pills on changes & resize
  React.useEffect(() => {
    syncIndicator(studioTabsRef.current, studioIndRef.current);
  }, [studioTab, syncIndicator]);

  React.useEffect(() => {
    syncIndicator(realmTabsRef.current, realmIndRef.current);
  }, [realm, syncIndicator]);

  React.useEffect(() => {
    syncIndicator(galleryTabsRef.current, galleryIndRef.current);
  }, [galleryMode, syncIndicator]);

  React.useEffect(() => {
    const syncAll = () => {
      syncIndicator(studioTabsRef.current, studioIndRef.current);
      syncIndicator(realmTabsRef.current, realmIndRef.current);
      syncIndicator(galleryTabsRef.current, galleryIndRef.current);
    };
    const timer = window.setTimeout(syncAll, 60);
    window.addEventListener("resize", syncAll);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("resize", syncAll);
    };
  }, [syncIndicator]);

  // Global keyboard shortcuts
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
    return () => window.removeEventListener("keydown", onKey);
  }, [cmdOpen, dossierFilm, authOpen, stepHero]);

  // ACT V — Vivid 3D Founding Pass (neutral defaults: zero personal info hardcoded)
  const [passName, setPassName] = React.useState("Collector");
  const [passHandle, setPassHandle] = React.useState("@cineaste");
  const [passFinish, setPassFinish] = React.useState<FinishId>("emerald");
  const [passFilmKey, setPassFilmKey] = React.useState("movie:693134");
  const passCardRef = React.useRef<HTMLDivElement | null>(null);
  const passGlareRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(PASS_PREFS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.name) setPassName(parsed.name);
        if (parsed.handle) setPassHandle(parsed.handle);
        if (parsed.finish && parsed.finish in FINISHES) setPassFinish(parsed.finish);
        if (parsed.passFilmKey) setPassFilmKey(parsed.passFilmKey);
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
        JSON.stringify({
          name: passName,
          handle: passHandle,
          finish: passFinish,
          passFilmKey,
        })
      );
    } catch {}
  }, [passName, passHandle, passFinish, passFilmKey]);

  const activePassFilm = filmMap.get(passFilmKey) || catalog[0];
  const activeFinish = FINISHES[passFinish];

  const handlePassMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const card = passCardRef.current;
    const glare = passGlareRef.current;
    if (!card || !glare) return;
    const r = card.getBoundingClientRect();
    const px = (e.clientX - r.left) / Math.max(1, r.width);
    const py = (e.clientY - r.top) / Math.max(1, r.height);
    card.style.transform = `rotateX(${((0.5 - py) * 14).toFixed(2)}deg) rotateY(${((px - 0.5) * 16).toFixed(2)}deg)`;
    glare.style.background = `radial-gradient(circle 260px at ${Math.round(px * 100)}% ${Math.round(py * 100)}%, rgba(255,255,255,0.18), transparent 68%)`;
  };

  const handlePassLeave = () => {
    if (passCardRef.current) {
      passCardRef.current.style.transform = "rotateX(0deg) rotateY(0deg)";
    }
    if (passGlareRef.current) {
      passGlareRef.current.style.background = "none";
    }
  };

  const handleDownloadPassPNG = () => {
    const c = document.createElement("canvas");
    c.width = 1200;
    c.height = 740;
    const ctx = c.getContext("2d");
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1200, 740);
    grad.addColorStop(0, activeFinish.c1);
    grad.addColorStop(0.55, "#090D16");
    grad.addColorStop(1, activeFinish.c2);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1200, 740);

    const bloom = ctx.createRadialGradient(920, 200, 30, 920, 200, 560);
    bloom.addColorStop(0, "rgba(52, 211, 153, 0.22)");
    bloom.addColorStop(1, "transparent");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, 1200, 740);

    const displayName = passName.trim() || "Collector";
    const displayHandle = passHandle.trim().startsWith("@")
      ? passHandle.trim()
      : `@${passHandle.trim() || "cineaste"}`;

    ctx.fillStyle = activeFinish.accent;
    ctx.font = '700 24px "Space Grotesk", sans-serif';
    ctx.fillText("CINÉASTE FOUNDING PASS", 76, 110);

    ctx.fillStyle = "#9BA6BC";
    ctx.font = '500 18px "JetBrains Mono", monospace';
    ctx.fillText("ARCHIVE PASS · NO. 085 · 2026", 76, 146);

    ctx.fillStyle = "#F6F8FC";
    ctx.font = '700 76px "Space Grotesk", sans-serif';
    ctx.fillText(displayName, 76, 385);

    ctx.fillStyle = "#CDD4E2";
    ctx.font = '500 28px "JetBrains Mono", monospace';
    ctx.fillText(displayHandle, 76, 440);

    ctx.fillStyle = "#828C9F";
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText("FEATURED FILM", 76, 610);
    ctx.fillStyle = "#F6F8FC";
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(`${activePassFilm.title} (${activePassFilm.year})`, 76, 650);

    ctx.textAlign = "right";
    ctx.fillStyle = "#828C9F";
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.fillText("VAULT QUEUE", 1124, 610);
    ctx.fillStyle = activeFinish.accent;
    ctx.font = '700 28px "Space Grotesk", sans-serif';
    ctx.fillText(`${vaultKeys.size} Title${vaultKeys.size === 1 ? "" : "s"}`, 1124, 650);

    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `cineaste-pass-${displayName.toLowerCase().replace(/\s+/g, "-")}.png`;
    a.click();
    showToast("Downloaded 1200×740 Founding Pass PNG");
  };

  // Vault Drawer items from real library store
  const vaultDrawerItems = React.useMemo(() => {
    const out: FlagshipFilm[] = [];
    for (const m of library.movies || []) {
      const mt = getMediaType(m);
      const match =
        vaultTab === "watchlist"
          ? isUnwatchedStatus(m.status)
          : vaultTab === "watched"
            ? isWatchedStatus(m.status)
            : Boolean(m.is_favorite);
      if (!match) continue;
      const tmdbId = Number(m.tmdb_id || m.id);
      const ck = `${mt}:${tmdbId}`;
      const existing = filmMap.get(ck);
      if (existing) {
        out.push(existing);
      } else {
        out.push({
          id: tmdbId,
          media_type: mt,
          title: m.title || "Untitled",
          year: String(m.release_date || m.first_air_date || "").slice(0, 4) || "—",
          lang: (m.original_language || "en").toUpperCase(),
          director: m.director || "",
          genres: [],
          realm: mt === "tv" ? "series" : "blockbusters",
          tint: [56, 189, 248],
          palette: ["#131722", "#22283A"],
          dna: [50, 50, 50, 50, 50, 50],
          overview: m.overview || "",
          poster_path: m.poster_path || null,
          backdrop_path: m.backdrop_path || null,
        });
      }
    }
    return out;
  }, [library.movies, vaultTab, filmMap]);

  const handleJourneyAction = () => {
    const act = activeJourney.action;
    if (act === "search") setCmdOpen(true);
    else if (act === "queue" && activeJourneyFilm) void handleToggleVault(activeJourneyFilm);
    else if (act === "vaults") {
      setStudioTab("vaults");
      document.getElementById("act-features")?.scrollIntoView({ behavior: "smooth" });
    } else if (act === "dossier" && activeJourneyFilm) openDossier(activeJourneyFilm);
    else if (act === "vault") setVaultOpen(true);
  };

  const activeHeroInVault = activeHero ? vaultKeys.has(getFilmKey(activeHero)) : false;
  const formattedHandle = passHandle.trim().startsWith("@")
    ? passHandle.trim()
    : `@${passHandle.trim() || "cineaste"}`;

  return (
    <div className="cineaste-flagship">
      {/* Scoped Typography: Space Grotesk + Plus Jakarta Sans (does not alter Dashboard/Discover/Library) */}
      <link
        rel="stylesheet"
        href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700&family=Space+Grotesk:wght@500;600;700&display=swap"
      />

      {/* Ambient Volumetric Light Canvas & 35mm Optical Grain */}
      <canvas ref={canvasRef} className="ambient-canvas" aria-hidden="true" />
      <div className="film-grain" aria-hidden="true" />

      {/* Scroll Progress Filament */}
      <div className="scroll-track" aria-hidden="true">
        <div ref={filamentRef} className="scroll-filament" />
      </div>

      {/* ==================================================================== */}
      {/* MINIMAL FLOATING NAVBAR (LOGO + CENTER LINKS + ICON-ONLY ACTIONS)    */}
      {/* ==================================================================== */}
      <header className="navbar-wrap">
        <div className="navbar smoked-glass">
          <a href="#act-premiere" className="brand" aria-label="CINÉASTE Home">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <rect x="3" y="3" width="18" height="18" rx="5" stroke="#F6F8FC" strokeWidth="2" />
              <path
                d="M15.5 9H9.5V15H15.5"
                stroke="#34D399"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>CINÉASTE</span>
          </a>

          <nav className="nav-links" aria-label="Primary Navigation">
            {NAV_SECTIONS.map((s) => (
              <a
                key={s.id}
                href={`#${s.id}`}
                className={`nav-link ${activeNav === s.id ? "active" : ""}`}
              >
                {s.label}
              </a>
            ))}
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              aria-label="Search movies and series"
              data-tip="Search (⌘K)"
              onClick={() => setCmdOpen(true)}
              className="hdr-icon-btn"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              aria-label="Open Personal Vault"
              data-tip="My Vault"
              onClick={() => setVaultOpen(true)}
              className="hdr-icon-btn"
            >
              <Bookmark className="w-4 h-4" />
              <span className="vault-dot-badge">{vaultKeys.size}</span>
            </button>

            <button
              type="button"
              aria-label="Sign In or Create Account"
              data-tip="Account"
              onClick={() => openAuth("signup")}
              className="hdr-icon-btn accent-icon"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* ==================================================================== */}
      {/* 1. ACT I — 3D PREMIERE STAGE (100SVH FIT)                            */}
      {/* ==================================================================== */}
      <section id="act-premiere">
        <div className="hero-bg-layer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroBgA || getFilmImageUrl(activeHero, "backdrop", isOnline, false)}
            alt=""
            onError={(e) => {
              e.currentTarget.src = fallbackPlateSvg(
                activeHero?.title || "CINÉASTE",
                activeHero?.year,
                "backdrop",
                false
              );
            }}
            className={`hero-bg-img ${heroBgToggle ? "visible" : ""}`}
          />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={heroBgB || getFilmImageUrl(activeHero, "backdrop", isOnline, false)}
            alt=""
            onError={(e) => {
              e.currentTarget.src = fallbackPlateSvg(
                activeHero?.title || "CINÉASTE",
                activeHero?.year,
                "backdrop",
                false
              );
            }}
            className={`hero-bg-img ${!heroBgToggle ? "visible" : ""}`}
          />
          <div className="hero-vignette" />
        </div>

        <div className="cf-container">
          <div ref={heroScrollWrapRef} className="hero-grid">
            <div>
              <div className="live-pill smoked-glass">
                <span className={`live-dot ${isOnline ? "" : "offline"}`} />
                <span>
                  {isOnline
                    ? "Personal Cinema OS · Live TMDB"
                    : "Offline Archive · Local Vault Ready"}
                </span>
              </div>

              <h1 className="hero-headline">
                <span className="hero-word" style={{ animationDelay: "0.04s" }}>
                  Cinema,
                </span>
                <span className="hero-word" style={{ animationDelay: "0.10s" }}>
                  curated
                </span>
                <span className="hero-word" style={{ animationDelay: "0.16s" }}>
                  by
                </span>
                <span className="hero-word" style={{ animationDelay: "0.22s" }}>
                  you.
                </span>
                <span
                  className="hero-gradient-line hero-word"
                  style={{ animationDelay: "0.28s" }}
                >
                  Discover. Track. Remember.
                </span>
              </h1>

              <p className="hero-lead">
                A distraction-free home for global and Indian cinema — save every
                recommendation, log screenings, and decode your living Taste DNA.
              </p>

              <div className="hero-ctas">
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="btn-primary"
                >
                  <span>Start Free</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => activeHero && openDossier(activeHero, true)}
                  className="btn-ghost"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Trailer</span>
                </button>

                <button
                  type="button"
                  onClick={() => activeHero && void handleToggleVault(activeHero)}
                  className={`btn-ghost ${activeHeroInVault ? "active-saved" : ""}`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>{activeHeroInVault ? "Saved" : "Queue"}</span>
                </button>
              </div>

              <div className="hero-micro-strip">
                <span className="hero-micro-item">
                  <Film className="w-3.5 h-3.5 text-[#34D399]" />
                  <strong>1M+</strong> Titles
                </span>
                <span className="hero-micro-item">
                  <Compass className="w-3.5 h-3.5 text-[#38BDF8]" />
                  <strong>5</strong> Realms
                </span>
                <span className="hero-micro-item">
                  <Shield className="w-3.5 h-3.5 text-[#34D399]" />
                  <strong>Zero</strong> Ads
                </span>
              </div>
            </div>

            <div className="hero-3d-wrap">
              <div
                ref={heroStageRef}
                className="hero-3d-stage"
                aria-label="Featured 3D Premiere Poster Stage"
              >
                {heroFilms.map((f, idx) => (
                  <div
                    key={getFilmKey(f)}
                    ref={(el) => {
                      heroCardElsRef.current[idx] = el;
                    }}
                    className="hero-3d-card"
                    onClick={() => {
                      if (idx === heroIdx) openDossier(f);
                      else {
                        heroTargetPosRef.current = idx;
                        heroTimerRef.current = 0;
                        setHeroIdx(idx);
                      }
                    }}
                  >
                    <div
                      ref={(el) => {
                        heroHaloElsRef.current[idx] = el;
                      }}
                      className="hero-card-halo"
                      style={{ background: `rgba(${f.tint.join(",")},0.36)` }}
                    />
                    <div
                      className="hero-card-inner"
                      style={{
                        background: `linear-gradient(155deg, ${f.palette[1]}, ${f.palette[0]})`,
                      }}
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(f, "poster", isOnline)}
                        alt={f.title}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(f.title, f.year, "poster");
                        }}
                      />
                      <div
                        ref={(el) => {
                          heroSheenElsRef.current[idx] = el;
                        }}
                        className="hero-card-sheen"
                      />
                    </div>
                    <div
                      className="hero-card-reflection"
                      style={{
                        background: `linear-gradient(180deg, ${f.palette[1]}, transparent)`,
                      }}
                    />
                  </div>
                ))}
              </div>

              <div className="active-film-ribbon smoked-glass">
                <div className="ribbon-top">
                  <div className="min-w-0 flex-1">
                    <div className="ribbon-meta">
                      {activeHero ? formatFilmMeta(activeHero) : ""}
                    </div>
                    <div className="ribbon-title">{activeHero?.title}</div>
                  </div>

                  <div className="ribbon-controls">
                    <button
                      type="button"
                      aria-label="Previous film"
                      onClick={() => stepHero(-1)}
                      className="circle-btn"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Next film"
                      onClick={() => stepHero(1)}
                      className="circle-btn"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => activeHero && openDossier(activeHero)}
                      className="btn-ghost"
                      style={{ padding: "8px 14px", fontSize: 12 }}
                    >
                      Details
                    </button>
                    <button
                      type="button"
                      onClick={() => activeHero && void handleToggleVault(activeHero)}
                      className="btn-primary"
                      style={{ padding: "8px 14px", fontSize: 12 }}
                    >
                      {activeHeroInVault ? "Saved" : "+ Queue"}
                    </button>
                  </div>
                </div>
                <div className="ribbon-progress-track">
                  <div ref={heroProgressRef} className="hero-progress-fill" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 2. ACT II — LIVE CINEMA OS STUDIO                                    */}
      {/* ==================================================================== */}
      <section id="act-features" className="section-pad">
        <div className="cf-container">
          <div className="section-header cf-reveal">
            <div>
              <div className="cf-eyebrow">01 &middot; INTERACTIVE CINEMA OS</div>
              <h2 className="section-title">
                Your screening room, <span>alive in real time.</span>
              </h2>
            </div>

            <div
              ref={studioTabsRef}
              className="sliding-tabs smoked-glass no-scrollbar"
            >
              <div ref={studioIndRef} className="sliding-indicator" />
              {(
                [
                  { id: "queue", label: "Screening Desk" },
                  { id: "dna", label: "Live Taste DNA" },
                  { id: "vaults", label: "3D Vaults" },
                ] as { id: StudioTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setStudioTab(t.id)}
                  className={`sliding-tab-btn ${studioTab === t.id ? "active" : ""}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="studio-shell cf-reveal-scale">
            {/* PANE 1: SCREENING DESK */}
            {studioTab === "queue" && activeDeskFilm && (
              <div className="studio-pane pane-queue">
                <div className="desk-spotlight">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(activeDeskFilm, "backdrop", isOnline, false)}
                    alt={activeDeskFilm.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(
                        activeDeskFilm.title,
                        activeDeskFilm.year,
                        "backdrop",
                        false
                      );
                    }}
                  />
                  <div className="desk-spotlight-scrim" />
                  <div className="relative z-10 flex flex-col gap-3.5">
                    <div className="flex items-center justify-between gap-2.5 flex-wrap">
                      <span
                        className="smoked-glass cf-mono px-3 py-1 rounded-full text-[10.5px]"
                        style={{ color: "var(--accent)" }}
                      >
                        {activeDeskDone ? "LOGGED IN DIARY" : "UP NEXT QUEUE"} &middot;{" "}
                        {activeDeskFilm.year}
                      </span>
                      <span className="cf-mono text-[12.5px] font-semibold text-[#F6F8FC]">
                        YOUR SCORE: {activeDeskScore.toFixed(1)} / 10
                      </span>
                    </div>

                    <div>
                      <h3 className="cf-display text-[clamp(24px,2.8vw,34px)] font-bold leading-[1.08] text-[#F6F8FC]">
                        {activeDeskFilm.title}
                      </h3>
                      <p className="text-[13px] text-[#CDD4E2] mt-1">
                        {activeDeskFilm.director} &middot;{" "}
                        {activeDeskFilm.genres.join(", ")}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          const key = getFilmKey(activeDeskFilm);
                          setDeskLogged((prev) => {
                            const next = new Set(prev);
                            if (next.has(key)) {
                              next.delete(key);
                              showToast(`Moved "${activeDeskFilm.title}" back to Queue`);
                            } else {
                              next.add(key);
                              showToast(
                                `Logged "${activeDeskFilm.title}" (${activeDeskScore.toFixed(1)}/10)`
                              );
                            }
                            return next;
                          });
                        }}
                        className="btn-primary"
                        style={{ padding: "9px 18px", fontSize: 12 }}
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{activeDeskDone ? "Logged as Watched" : "Log as Watched"}</span>
                      </button>

                      <div
                        className="inline-flex items-center gap-2 px-3.5 py-2 rounded-full"
                        style={{ background: "rgba(13,16,24,0.85)" }}
                      >
                        <span className="cf-mono text-[10.5px] text-[#828C9F]">RATE</span>
                        <input
                          type="range"
                          aria-label="Your personal rating score"
                          min="6.0"
                          max="10.0"
                          step="0.2"
                          value={activeDeskScore}
                          onChange={(e) => {
                            const val = Number(e.target.value);
                            const key = getFilmKey(activeDeskFilm);
                            setDeskScores((prev) => ({ ...prev, [key]: val }));
                            setDeskLogged((prev) => new Set(prev).add(key));
                          }}
                          style={{ width: 110, accentColor: "#34D399", cursor: "pointer" }}
                        />
                      </div>

                      <button
                        type="button"
                        onClick={() => openDossier(activeDeskFilm)}
                        className="btn-ghost"
                        style={{ padding: "9px 14px", fontSize: 12 }}
                      >
                        Inspect Dossier
                      </button>
                    </div>
                  </div>
                </div>

                <div className="desk-queue-list">
                  <div className="flex items-center justify-between px-1 pb-1">
                    <span className="cf-mono text-[10.5px] tracking-[0.14em] text-[#828C9F]">
                      UP NEXT QUEUE &middot; CLICK TO PROJECT
                    </span>
                    <span className="cf-mono text-[11px] text-[#34D399]">
                      {deskLogged.size} / {deskFilms.length} LOGGED
                    </span>
                  </div>

                  <div className="flex flex-col gap-[9px]">
                    {deskFilms.map((f) => {
                      const k = getFilmKey(f);
                      const active = k === deskActiveKey;
                      const logged = deskLogged.has(k);
                      const sc = deskScores[k] ?? 9.0;
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setDeskActiveKey(k)}
                          className={`desk-queue-row ${active ? "active" : ""}`}
                        >
                          <div
                            className="w-[42px] aspect-[2/3] rounded-[8px] overflow-hidden shrink-0"
                            style={{
                              background: `linear-gradient(155deg,${f.palette[1]},${f.palette[0]})`,
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getFilmImageUrl(f, "poster", isOnline)}
                              alt={f.title}
                              onError={(e) => {
                                e.currentTarget.src = fallbackPlateSvg(
                                  f.title,
                                  f.year,
                                  "poster"
                                );
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="cf-display text-[14.5px] font-bold text-[#F6F8FC] truncate">
                              {f.title}
                            </div>
                            <div className="cf-mono text-[10.5px] text-[#828C9F] mt-0.5 truncate">
                              {f.year} &middot; {f.genres.join(", ")}
                            </div>
                          </div>
                          <span
                            className="cf-mono text-[10.5px] px-2.5 py-1 rounded-full shrink-0"
                            style={{
                              background: logged
                                ? "var(--accent-soft)"
                                : "rgba(255,255,255,0.06)",
                              color: logged ? "var(--accent)" : "var(--muted)",
                            }}
                          >
                            {logged ? `★ ${sc.toFixed(1)}` : "QUEUED"}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PANE 2: LIVE TASTE DNA RADAR */}
            {studioTab === "dna" && (
              <div className="studio-pane pane-dna">
                <div className="dna-radar-box">
                  <canvas ref={dnaCanvasRef} className="dna-radar-canvas" />
                  <div className="absolute top-4 left-[18px]">
                    <div className="cf-mono text-[10px] tracking-[0.16em] text-[#34D399]">
                      LIVE ARCHETYPE
                    </div>
                    <div className="cf-display text-[20px] font-bold mt-0.5 text-[#F6F8FC]">
                      {dnaStats.archetype}
                    </div>
                  </div>
                  <div className="absolute bottom-4 right-[18px] text-right">
                    <div className="cf-mono text-[10px] tracking-[0.14em] text-[#828C9F]">
                      {dnaStats.meanCaption}
                    </div>
                    <div className="cf-mono text-[16px] font-bold text-[#F6F8FC]">
                      {dnaStats.meanLabel}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col gap-[18px]">
                  <div>
                    <div className="cf-eyebrow">REAL-TIME TASTE CALIBRATION</div>
                    <h3 className="cf-display text-[24px] font-bold mt-1.5 text-[#F6F8FC]">
                      Toggle films to reshape your DNA.
                    </h3>
                    <p className="text-[13.5px] text-[#828C9F] mt-1.5">
                      Every film you watch or favorite dynamically evolves your cinema
                      fingerprint.
                    </p>
                  </div>

                  <div className="dna-chips-grid grid grid-cols-2 gap-2.5">
                    {DNA_CHIP_KEYS.map((k) => {
                      const f = filmMap.get(k);
                      if (!f) return null;
                      const active = dnaSelected.has(k);
                      return (
                        <button
                          key={k}
                          type="button"
                          onClick={() => {
                            setDnaSelected((prev) => {
                              const next = new Set(prev);
                              if (next.has(k) && next.size > 1) next.delete(k);
                              else next.add(k);
                              return next;
                            });
                          }}
                          className={`dna-film-chip ${active ? "active" : ""}`}
                        >
                          <div
                            className="w-[34px] aspect-[2/3] rounded-[7px] overflow-hidden shrink-0"
                            style={{
                              background: `linear-gradient(155deg,${f.palette[1]},${f.palette[0]})`,
                            }}
                          >
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={getFilmImageUrl(f, "poster", isOnline)}
                              alt={f.title}
                              onError={(e) => {
                                e.currentTarget.src = fallbackPlateSvg(
                                  f.title,
                                  f.year,
                                  "poster"
                                );
                              }}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="min-w-0 text-left flex-1">
                            <div className="text-[12.5px] font-semibold text-[#F6F8FC] truncate">
                              {f.title}
                            </div>
                            <div
                              className="cf-mono text-[10px]"
                              style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                            >
                              {active ? "ACTIVE SIGNAL" : "CLICK TO ADD"}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* PANE 3: 3D FANNED CURATED VAULTS */}
            {studioTab === "vaults" && (
              <div className="studio-pane pane-vaults">
                {VAULT_DEFS.map((v) => {
                  const lead = filmMap.get(v.keys[0]);
                  return (
                    <div key={v.id} className="vault-showcase-card">
                      {lead && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          className="vault-bg-blur"
                          src={getFilmImageUrl(lead, "backdrop", isOnline, false)}
                          alt=""
                          onError={(e) => {
                            e.currentTarget.src = fallbackPlateSvg(
                              lead.title,
                              lead.year,
                              "backdrop",
                              false
                            );
                          }}
                        />
                      )}
                      <div
                        aria-hidden="true"
                        className="absolute inset-0"
                        style={{
                          background:
                            "linear-gradient(180deg, rgba(8,10,16,0.52) 0%, rgba(8,10,16,0.92) 100%)",
                        }}
                      />

                      <div className="relative z-10 flex justify-between items-center">
                        <span className="cf-mono text-[10px] tracking-[0.16em] text-[#34D399]">
                          {v.tag}
                        </span>
                        <span className="cf-mono text-[10.5px] text-[#CDD4E2]">
                          {v.keys.length} FILMS
                        </span>
                      </div>

                      <div className="vault-fan">
                        {v.keys.map((fk, i) => {
                          const f = filmMap.get(fk);
                          if (!f) return null;
                          return (
                            <div
                              key={fk}
                              className={`vault-fan-poster vf-${i}`}
                              onClick={() => openDossier(f)}
                              style={{
                                background: `linear-gradient(155deg,${f.palette[1]},${f.palette[0]})`,
                              }}
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={getFilmImageUrl(f, "poster", isOnline)}
                                alt={f.title}
                                onError={(e) => {
                                  e.currentTarget.src = fallbackPlateSvg(
                                    f.title,
                                    f.year,
                                    "poster"
                                  );
                                }}
                                className="w-full h-full object-cover"
                              />
                            </div>
                          );
                        })}
                      </div>

                      <div className="relative z-10 flex items-end justify-between gap-3">
                        <div className="min-w-0">
                          <div className="cf-display text-[19px] font-bold text-[#F6F8FC]">
                            {v.name}
                          </div>
                          <div className="text-[12px] text-[#828C9F] mt-0.5">
                            Click any poster or queue entire shelf
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleSaveVaultShelf(v.keys)}
                          className="btn-primary shrink-0"
                          style={{ padding: "8px 14px", fontSize: 11.5 }}
                        >
                          + Save All
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 3. ACT III — KINETIC EXPANDING WIDESCREEN SLATES                     */}
      {/* ==================================================================== */}
      <section id="act-slates" className="section-pad">
        <div className="cf-container">
          <div className="section-header cf-reveal">
            <div>
              <div className="cf-eyebrow">02 &middot; FIVE CURATED REALMS</div>
              <h2 className="section-title">
                Widescreen slates <span>across world cinema.</span>
              </h2>
            </div>

            <div
              ref={realmTabsRef}
              className="sliding-tabs smoked-glass no-scrollbar"
            >
              <div ref={realmIndRef} className="sliding-indicator" />
              {REALM_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setRealm(t.id);
                    setExpandedSlate(0);
                  }}
                  className={`sliding-tab-btn ${realm === t.id ? "active" : ""}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="slates-container cf-reveal-scale no-scrollbar">
            {realmFilms.map((f, idx) => {
              const inV = vaultKeys.has(getFilmKey(f));
              const expanded = idx === expandedSlate;
              return (
                <article
                  key={getFilmKey(f)}
                  onMouseEnter={() => setExpandedSlate(idx)}
                  onClick={(e) => {
                    if ((e.target as HTMLElement)?.closest("button")) return;
                    setExpandedSlate(idx);
                  }}
                  className={`slate-blade ${expanded ? "expanded" : ""}`}
                  style={{
                    background: `linear-gradient(155deg,${f.palette[1]},${f.palette[0]})`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    className="slate-img"
                    src={getFilmImageUrl(f, "backdrop", isOnline, false)}
                    alt={f.title}
                    loading="lazy"
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(
                        f.title,
                        f.year,
                        "backdrop",
                        false
                      );
                    }}
                  />
                  <div className="slate-scrim" />

                  <div className="slate-collapsed">
                    <span className="cf-mono text-[11px] text-[#34D399]">
                      0{idx + 1}
                    </span>
                    <span className="vertical-title">{f.title}</span>
                    <span className="cf-mono text-[10.5px] text-[#828C9F]">
                      {f.year}
                    </span>
                  </div>

                  <div className="slate-expanded">
                    <div className="flex items-center justify-between gap-2.5">
                      <span className="smoked-glass cf-mono px-3 py-1 rounded-full text-[10.5px] text-[#34D399]">
                        {f.media_type === "tv" ? "SERIES" : "FILM"} &middot;{" "}
                        {f.year}
                        {typeof f.imdb_rating === "number" && f.imdb_rating > 0
                          ? ` · IMDb ${f.imdb_rating.toFixed(1)}`
                          : ""}
                      </span>
                      <span className="text-[12px] text-[#CDD4E2] font-medium truncate">
                        {f.director}
                      </span>
                    </div>

                    <div className="max-w-[460px]">
                      <div className="cf-mono text-[11px] tracking-[0.08em] uppercase text-[#828C9F]">
                        {f.genres.join(", ")}
                      </div>
                      <h3 className="cf-display text-[clamp(22px,2.3vw,30px)] font-bold mt-1.5 leading-[1.1] text-[#F6F8FC]">
                        {f.title}
                      </h3>
                      <p className="mt-2 text-[13.5px] text-[#CDD4E2] leading-[1.55] line-clamp-2">
                        {f.overview}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => openDossier(f)}
                          className="btn-primary"
                          style={{ padding: "9px 16px", fontSize: 12 }}
                        >
                          Details
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleToggleVault(f)}
                          className={`btn-ghost ${inV ? "active-saved" : ""}`}
                          style={{ padding: "9px 16px", fontSize: 12 }}
                        >
                          {inV ? "Saved" : "+ Queue"}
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

      {/* ==================================================================== */}
      {/* 4. ACT IV — 3D SPATIAL GALLERY + INTERACTIVE 35MM SCREENING REEL     */}
      {/* ==================================================================== */}
      <section id="act-gallery" className="section-pad">
        <div className="cf-container">
          <div className="section-header cf-reveal">
            <div>
              <div className="cf-eyebrow">03 &middot; SPATIAL BROWSING</div>
              <h2 className="section-title">
                Browse cinema <span>in three dimensions.</span>
              </h2>
            </div>

            <div
              ref={galleryTabsRef}
              className="sliding-tabs smoked-glass no-scrollbar"
            >
              <div ref={galleryIndRef} className="sliding-indicator" />
              {GALLERY_MODE_TABS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setGalleryMode(t.id)}
                  className={`sliding-tab-btn ${galleryMode === t.id ? "active" : ""}`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div ref={galleryVpRef} className="gallery-viewport cf-reveal-scale">
            <div className="gallery-ghost-title">{activeGalleryFilm?.title}</div>
            <div className="gallery-stage">
              {galleryFilms.map((f, idx) => (
                <div
                  key={getFilmKey(f)}
                  ref={(el) => {
                    gallerySlabElsRef.current[idx] = el;
                  }}
                  className="gallery-slab"
                  onClick={() => {
                    const n = galleryFilms.length || 12;
                    const curNorm = ((Math.round(galleryTargetRef.current) % n) + n) % n;
                    if (curNorm === idx) openDossier(f);
                    else {
                      let diff = idx - curNorm;
                      if (diff > n / 2) diff -= n;
                      if (diff < -n / 2) diff += n;
                      galleryTargetRef.current = Math.round(galleryTargetRef.current) + diff;
                      setGalleryIdx(idx);
                    }
                  }}
                  style={{
                    background: `linear-gradient(155deg,${f.palette[1]},${f.palette[0]})`,
                  }}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(f, "poster", isOnline)}
                    alt={f.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(f.title, f.year, "poster");
                    }}
                  />
                </div>
              ))}
            </div>

            <div className="gallery-hud smoked-glass">
              <button
                type="button"
                aria-label="Previous gallery film"
                onClick={() => {
                  const n = galleryFilms.length || 12;
                  galleryTargetRef.current = Math.round(galleryTargetRef.current) - 1;
                  setGalleryIdx(((Math.round(galleryTargetRef.current) % n) + n) % n);
                }}
                className="circle-btn"
                style={{ width: 30, height: 30 }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <div className="text-center min-w-[128px] sm:min-w-[150px]">
                <div className="cf-display text-[13.5px] sm:text-[14px] font-bold text-[#F6F8FC] truncate">
                  {activeGalleryFilm?.title}
                </div>
                <div className="cf-mono text-[10.5px] text-[#34D399]">
                  {activeGalleryFilm?.year}
                  {typeof activeGalleryFilm?.imdb_rating === "number" &&
                  activeGalleryFilm.imdb_rating > 0
                    ? ` · IMDb ${activeGalleryFilm.imdb_rating.toFixed(1)}`
                    : ` · ${activeGalleryFilm?.lang || "Cinema"}`}
                </div>
              </div>
              <button
                type="button"
                aria-label="Next gallery film"
                onClick={() => {
                  const n = galleryFilms.length || 12;
                  galleryTargetRef.current = Math.round(galleryTargetRef.current) + 1;
                  setGalleryIdx(((Math.round(galleryTargetRef.current) % n) + n) % n);
                }}
                className="circle-btn"
                style={{ width: 30, height: 30 }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => activeGalleryFilm && openDossier(activeGalleryFilm)}
                className="btn-primary"
                style={{ padding: "7px 14px", fontSize: 11.5 }}
              >
                Inspect
              </button>
            </div>
          </div>

          {/* Interactive 35mm Screening Journey Reel */}
          <div className="journey-stage cf-reveal-scale">
            <div className="journey-steps">
              <div className="px-3 pb-2.5">
                <div className="cf-eyebrow">THE SCREENING RITUAL</div>
                <div className="cf-display text-[21px] font-bold mt-1 text-[#F6F8FC]">
                  From spark to permanent memory.
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                {JOURNEY_STEPS.map((s, i) => {
                  const active = i === journeyIdx;
                  return (
                    <button
                      key={s.num}
                      type="button"
                      onMouseEnter={() => setJourneyIdx(i)}
                      onClick={() => setJourneyIdx(i)}
                      className={`journey-step-btn ${active ? "active" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className="cf-mono text-[11px] font-semibold"
                          style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                        >
                          {s.num}
                        </span>
                        <span
                          className="cf-display text-[15.5px] font-bold"
                          style={{ color: active ? "var(--ink)" : "var(--ink-soft)" }}
                        >
                          {s.label}
                        </span>
                      </div>
                      <span
                        className="cf-mono text-[10px]"
                        style={{ color: active ? "var(--accent)" : "var(--muted)" }}
                      >
                        {s.chip.split("·")[0].trim()}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div
                className="mt-3.5 px-3.5 py-3 rounded-[14px] flex flex-wrap gap-3.5 cf-mono text-[10.5px] text-[#828C9F]"
                style={{ background: "rgba(255,255,255,0.03)" }}
              >
                <span className="text-[#34D399]">● ZERO ADS</span>
                <span>● INDIAN + GLOBAL</span>
                <span>● INLINE HD TRAILERS</span>
                <span>● OPEN EXPORTS</span>
              </div>
            </div>

            <div className="journey-visual-viewport">
              {activeJourneyFilm && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  className="journey-visual-bg"
                  src={getFilmImageUrl(activeJourneyFilm, "backdrop", isOnline, false)}
                  alt=""
                  onError={(e) => {
                    e.currentTarget.src = fallbackPlateSvg(
                      activeJourneyFilm.title,
                      activeJourneyFilm.year,
                      "backdrop",
                      false
                    );
                  }}
                />
              )}
              <div className="journey-visual-scrim" />

              <div className="relative z-10 w-full flex items-end justify-between gap-[18px] flex-wrap">
                <div className="flex items-end gap-4 min-w-0 flex-1">
                  <div
                    className="w-[82px] aspect-[2/3] rounded-[12px] overflow-hidden shrink-0"
                    style={{
                      boxShadow: "0 20px 44px rgba(0,0,0,0.9)",
                      background: "var(--bg-elevated)",
                    }}
                  >
                    {activeJourneyFilm && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={getFilmImageUrl(activeJourneyFilm, "poster", isOnline)}
                        alt={activeJourneyFilm.title}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(
                            activeJourneyFilm.title,
                            activeJourneyFilm.year,
                            "poster"
                          );
                        }}
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0">
                    <span className="smoked-glass cf-mono inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10.5px] text-[#34D399]">
                      {activeJourney.chip}
                    </span>
                    <h3 className="cf-display text-[22px] sm:text-[26px] font-bold mt-2 leading-[1.1] text-[#F6F8FC]">
                      {activeJourney.title}
                    </h3>
                    <p className="text-[13.5px] text-[#CDD4E2] mt-1 max-w-[44ch]">
                      {activeJourney.sub}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handleJourneyAction}
                  className="btn-primary shrink-0"
                  style={{ padding: "10px 18px", fontSize: 12 }}
                >
                  {activeJourney.cta}
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ==================================================================== */}
      {/* 5. ACT V — VIVID 3D FOUNDING PASS                                    */}
      {/* ==================================================================== */}
      <section id="act-pass" className="section-pad">
        <div className="cf-container">
          <div className="section-header cf-reveal">
            <div>
              <div className="cf-eyebrow">04 &middot; FOUNDING ACCESS</div>
              <h2 className="section-title">
                Claim your <span>Cinéaste Founding Pass.</span>
              </h2>
            </div>
          </div>

          <div className="pass-grid">
            <div className="cf-reveal flex flex-col gap-5">
              <div className="pass-stage">
                <div
                  ref={passCardRef}
                  onMouseMove={handlePassMove}
                  onMouseLeave={handlePassLeave}
                  className="founding-pass-card"
                >
                  {/* Vivid Full-Color Widescreen Backdrop */}
                  {activePassFilm && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      className="pass-bg-img"
                      src={getFilmImageUrl(activePassFilm, "backdrop", isOnline, false)}
                      alt=""
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(
                          activePassFilm.title,
                          activePassFilm.year,
                          "backdrop",
                          false
                        );
                      }}
                    />
                  )}
                  <div
                    className="pass-finish-layer"
                    style={{ background: activeFinish.bg }}
                  />
                  <div ref={passGlareRef} className="pass-glare" />

                  {/* Pass Content + Embedded 3D Movie Poster */}
                  <div className="pass-layout">
                    <div className="pass-left-col">
                      <div>
                        <div
                          className="cf-display text-[11.5px] font-bold tracking-[0.22em]"
                          style={{ color: activeFinish.accent }}
                        >
                          CINÉASTE FOUNDING
                        </div>
                        <div className="cf-mono text-[10.5px] text-[#F6F8FC]/70 mt-1">
                          ARCHIVE PASS &middot; NO. 085
                        </div>
                      </div>

                      <div className="my-auto py-2">
                        <div
                          className="cf-display text-[clamp(24px,2.8vw,34px)] font-bold text-white truncate"
                          style={{ textShadow: "0 4px 20px rgba(0,0,0,0.6)" }}
                        >
                          {passName.trim() || "Collector"}
                        </div>
                        <div className="cf-mono text-[12.5px] text-[#F6F8FC]/85 mt-0.5 truncate">
                          {formattedHandle}
                        </div>
                      </div>

                      <div className="flex items-end gap-5">
                        <div className="min-w-0">
                          <div className="cf-mono text-[9px] tracking-[0.16em] text-[#F6F8FC]/60">
                            FEATURED FILM
                          </div>
                          <div className="text-[13px] font-bold text-white mt-0.5 truncate">
                            {activePassFilm?.title}
                          </div>
                        </div>
                        <div className="shrink-0">
                          <div className="cf-mono text-[9px] tracking-[0.16em] text-[#F6F8FC]/60">
                            VAULT
                          </div>
                          <div
                            className="cf-mono text-[13px] font-bold mt-0.5"
                            style={{ color: activeFinish.accent }}
                          >
                            {vaultKeys.size} Title{vaultKeys.size === 1 ? "" : "s"}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Crisp 3D Floating Movie Poster */}
                    <div className="pass-poster-frame">
                      {activePassFilm && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={getFilmImageUrl(activePassFilm, "poster", isOnline)}
                          alt={`${activePassFilm.title} poster`}
                          onError={(e) => {
                            e.currentTarget.src = fallbackPlateSvg(
                              activePassFilm.title,
                              activePassFilm.year,
                              "poster"
                            );
                          }}
                        />
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <div className="tier-compare-grid">
                <div className="tier-card">
                  <div className="cf-eyebrow">FREE FOREVER</div>
                  <div className="cf-display text-[28px] font-bold mt-1.5 text-[#F6F8FC]">
                    ₹0{" "}
                    <span className="text-[12px] font-medium text-[#828C9F]">
                      / forever
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#CDD4E2] mt-1.5">
                    Watchlist &middot; Diary &middot; 5 Realms &middot; 3 Vaults
                  </div>
                </div>
                <div className="tier-card pro-card">
                  <div className="cf-eyebrow">OPTIONAL PRO</div>
                  <div className="cf-display text-[28px] font-bold mt-1.5 text-[#F6F8FC]">
                    ₹299{" "}
                    <span className="text-[12px] font-medium text-[#828C9F]">
                      / month
                    </span>
                  </div>
                  <div className="text-[12.5px] text-[#CDD4E2] mt-1.5">
                    Unlimited Vaults &middot; AI Mood &middot; Full DNA
                  </div>
                </div>
              </div>
            </div>

            <div
              className="surface-card cf-reveal rounded-[24px] p-[26px] flex flex-col gap-[18px]"
              style={{ ["--d" as any]: "80ms" }}
            >
              <div>
                <label htmlFor="pass-name-input" className="field-label">
                  Your Name
                </label>
                <input
                  id="pass-name-input"
                  type="text"
                  maxLength={28}
                  value={passName}
                  onChange={(e) => setPassName(e.target.value)}
                  className="dark-input"
                />
              </div>

              <div>
                <label htmlFor="pass-handle-input" className="field-label">
                  Collector Handle
                </label>
                <input
                  id="pass-handle-input"
                  type="text"
                  maxLength={28}
                  value={passHandle}
                  onChange={(e) => setPassHandle(e.target.value)}
                  className="dark-input"
                />
              </div>

              <div>
                <span className="field-label">Card Finish</span>
                <div className="flex flex-wrap gap-2">
                  {(Object.keys(FINISHES) as FinishId[]).map((id) => {
                    const active = passFinish === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setPassFinish(id)}
                        className={active ? "btn-primary" : "btn-ghost"}
                        style={{ padding: "8px 15px", fontSize: 12 }}
                      >
                        {FINISHES[id].label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <span className="field-label">Featured Movie &amp; Backdrop</span>
                <div className="swatch-grid">
                  {SWATCH_KEYS.map((k) => {
                    const f = filmMap.get(k);
                    if (!f) return null;
                    return (
                      <button
                        key={k}
                        type="button"
                        title={f.title}
                        onClick={() => setPassFilmKey(k)}
                        className={`scene-swatch ${k === passFilmKey ? "active" : ""}`}
                        style={{
                          background: `linear-gradient(145deg,${f.palette[1]},${f.palette[0]})`,
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={getFilmImageUrl(f, "backdrop", isOnline, false)}
                          alt={f.title}
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = fallbackPlateSvg(
                              f.title,
                              f.year,
                              "backdrop",
                              false
                            );
                          }}
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openAuth("signup")}
                  className="btn-primary flex-1"
                >
                  <span>Claim Free Account</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadPassPNG}
                  className="btn-ghost"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download PNG</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Minimal Footer */}
      <footer>
        <div className="cf-container flex flex-wrap items-center justify-between gap-3.5">
          <div className="flex items-center gap-2.5">
            <span className="cf-display text-[13px] font-bold tracking-[0.24em] text-[#F6F8FC]">
              CINÉASTE
            </span>
            <span className="text-[12.5px] text-[#828C9F]">Personal Cinema OS</span>
          </div>
          <div className="cf-mono text-[11.5px] text-[#828C9F]">
            {isOnline ? "Live TMDB v3 · Pure Obsidian" : "Offline Archive · Local Vault"}
          </div>
        </div>
      </footer>

      {/* Overlays */}
      <CommandSearchModal
        open={cmdOpen}
        isOnline={isOnline}
        catalog={catalog}
        vaultKeys={vaultKeys}
        onClose={() => setCmdOpen(false)}
        onToggleVault={(f) => void handleToggleVault(f)}
        onInspect={(f) => openDossier(f)}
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
        onToggleVault={(f) => void handleToggleVault(f)}
        onToggleFavorite={(f) => void handleToggleFavorite(f)}
        onRate={handleRateFilm}
        onInspectSimilar={(f) => openDossier(f)}
        onRegisterFilm={registerFilm}
      />

      <VaultDrawer
        open={vaultOpen}
        isOnline={isOnline}
        tab={vaultTab}
        items={vaultDrawerItems}
        watchlistCount={vaultKeys.size}
        watchedCount={watchedKeys.size}
        onTabChange={setVaultTab}
        onClose={() => setVaultOpen(false)}
        onInspect={(f) => openDossier(f)}
        onMarkWatched={(f) => void handleMarkWatched(f)}
        onRemove={(f) => {
          if (vaultTab === "favorites") void handleToggleFavorite(f);
          else void library.removeFromWatchlist(f.id, f.media_type);
        }}
      />

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        defaultMode={authMode}
      />

      {toast && (
        <div role="status" aria-live="polite" className="cf-toast">
          {toast}
        </div>
      )}
    </div>
  );
}
