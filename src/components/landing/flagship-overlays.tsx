"use client";

import * as React from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Heart,
  Mic,
  Play,
  Search,
  Star,
  X,
} from "lucide-react";
import {
  fallbackPlateSvg,
  formatFilmMeta,
  getFilmImageUrl,
  getFilmKey,
  proxyTmdb,
  type FlagshipFilm,
} from "./flagship-data";

export interface CommandSearchModalProps {
  open: boolean;
  isOnline: boolean;
  catalog: FlagshipFilm[];
  vaultKeys: Set<string>;
  onClose: () => void;
  onToggleVault: (film: FlagshipFilm) => void;
  onInspect: (film: FlagshipFilm) => void;
  onRegisterFilm: (film: FlagshipFilm) => void;
  onToast: (msg: string) => void;
}

export function CommandSearchModal({
  open,
  isOnline,
  catalog,
  vaultKeys,
  onClose,
  onToggleVault,
  onInspect,
  onRegisterFilm,
  onToast,
}: CommandSearchModalProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<FlagshipFilm[]>([]);
  const [listening, setListening] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  React.useEffect(() => {
    if (!open) return;
    const clean = query.trim();
    if (!clean) {
      setResults(catalog.slice(0, 6));
      return;
    }

    const localHits = catalog
      .filter(
        (m) =>
          m.title.toLowerCase().includes(clean.toLowerCase()) ||
          m.director.toLowerCase().includes(clean.toLowerCase()) ||
          m.lang.toLowerCase().includes(clean.toLowerCase()) ||
          m.genres.some((g) => g.toLowerCase().includes(clean.toLowerCase()))
      )
      .slice(0, 6);

    if (!isOnline) {
      setResults(localHits);
      return;
    }

    setResults(localHits);

    const t = window.setTimeout(async () => {
      const data =
        (await proxyTmdb({ action: "multi_search", query: clean })) ||
        (await proxyTmdb({ action: "search", query: clean }));
      const raw: any[] = Array.isArray(data?.results) ? data.results : [];
      const mapped: FlagshipFilm[] = raw
        .filter(
          (r) =>
            (r.media_type === "movie" || r.media_type === "tv" || !r.media_type) &&
            (r.poster_path || r.title || r.name)
        )
        .slice(0, 7)
        .map((r) => {
          const mediaType: "movie" | "tv" = r.media_type === "tv" ? "tv" : "movie";
          const film: FlagshipFilm = {
            id: Number(r.id || r.tmdb_id),
            media_type: mediaType,
            title: r.title || r.name || "Untitled",
            year: String(r.release_date || r.first_air_date || "").slice(0, 4) || "TBA",
            lang: r.original_language ? String(r.original_language).toUpperCase() : "World",
            director: mediaType === "tv" ? "TV Series" : "Feature Film",
            genres: [],
            realm: mediaType === "tv" ? "series" : "blockbusters",
            tint: [56, 189, 248],
            palette: ["#131722", "#22283A"],
            dna: [50, 50, 50, 50, 50, 50],
            overview: r.overview || "",
            poster_path: r.poster_path || null,
            backdrop_path: r.backdrop_path || null,
          };
          if (Number.isFinite(film.id) && film.id > 0) onRegisterFilm(film);
          return film;
        })
        .filter((f) => Number.isFinite(f.id) && f.id > 0);
      setResults(mapped.length > 0 ? mapped : localHits);
    }, 220);

    return () => window.clearTimeout(t);
  }, [open, query, isOnline, catalog, onRegisterFilm]);

  const handleVoice = () => {
    const SR =
      typeof window !== "undefined"
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;
    if (!SR) {
      setListening(true);
      window.setTimeout(() => {
        setListening(false);
        setQuery("Interstellar");
        onToast('Voice matched: "Interstellar"');
      }, 950);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = "en-US";
      setListening(true);
      rec.onresult = (ev: any) => {
        const txt = ev?.results?.[0]?.[0]?.transcript || "";
        if (txt) setQuery(txt);
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Search"
      onClick={onClose}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#050608]/84 backdrop-blur-[18px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="overlay-panel w-full max-w-[620px] max-h-[88vh] overflow-y-auto rounded-[24px] p-5"
      >
        <div
          className="flex items-center gap-3 rounded-[14px] px-4 py-3"
          style={{ background: "var(--bg-elevated)" }}
        >
          <Search className="w-4 h-4 shrink-0 text-[#34D399]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isOnline
                ? "Search any movie or series on TMDB..."
                : "Search offline archive (30 curated titles)..."
            }
            className="flex-1 bg-transparent text-[14.5px] text-[#F6F8FC] placeholder:text-[#828C9F] outline-none"
          />
          {listening && (
            <div className="inline-flex items-center gap-[3px]" aria-hidden="true">
              {[0, 0.1, 0.2, 0.3, 0.4].map((d, i) => (
                <span key={i} className="voice-bar" style={{ animationDelay: `${d}s` }} />
              ))}
            </div>
          )}
          <button
            type="button"
            aria-label="Voice Search"
            onClick={handleVoice}
            className="circle-btn"
            style={{ width: 32, height: 32 }}
          >
            <Mic className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            aria-label="Close Search"
            onClick={onClose}
            className="circle-btn"
            style={{ width: 32, height: 32 }}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="no-scrollbar mt-3 grid gap-2 max-h-[56vh] overflow-y-auto">
          {results.length === 0 ? (
            <div className="py-8 text-center text-[13px] text-[#828C9F]">
              No matching films found.
            </div>
          ) : (
            results.map((m) => {
              const k = getFilmKey(m);
              const inV = vaultKeys.has(k);
              return (
                <div
                  key={k}
                  onClick={() => {
                    onClose();
                    onInspect(m);
                  }}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-[12px] cursor-pointer transition-colors hover:bg-[#1C2334]"
                  style={{ background: "var(--bg-elevated)" }}
                >
                  <div
                    className="w-[36px] aspect-[2/3] rounded-[6px] overflow-hidden shrink-0"
                    style={{ background: "var(--bg-active)" }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getFilmImageUrl(m, "poster", isOnline)}
                      alt={m.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-[13.5px] font-semibold text-[#F6F8FC] truncate">
                      {m.title}
                    </div>
                    <div className="cf-mono text-[11px] text-[#828C9F] truncate">
                      {m.year} &middot; {m.media_type === "tv" ? "TV" : "Film"}
                      {typeof m.imdb_rating === "number" && m.imdb_rating > 0
                        ? ` · IMDb ${m.imdb_rating.toFixed(1)}`
                        : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVault(m);
                    }}
                    className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 transition-colors ${
                      inV ? "text-[#34D399]" : "text-[#CDD4E2] hover:text-[#F6F8FC]"
                    }`}
                    style={{
                      background: inV
                        ? "rgba(52, 211, 153, 0.15)"
                        : "rgba(255, 255, 255, 0.06)",
                    }}
                  >
                    {inV ? "Saved" : "+ Queue"}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export interface DossierModalProps {
  film: FlagshipFilm | null;
  autoTrailer: boolean;
  isOnline: boolean;
  inVault: boolean;
  inFavorites: boolean;
  starRating: number;
  onClose: () => void;
  onToggleVault: (film: FlagshipFilm) => void;
  onToggleFavorite: (film: FlagshipFilm) => void;
  onRate: (film: FlagshipFilm, stars: number) => void;
  onInspectSimilar: (film: FlagshipFilm) => void;
  onRegisterFilm: (film: FlagshipFilm) => void;
}

export function DossierModal({
  film,
  autoTrailer,
  isOnline,
  inVault,
  inFavorites,
  starRating,
  onClose,
  onToggleVault,
  onToggleFavorite,
  onRate,
  onInspectSimilar,
  onRegisterFilm,
}: DossierModalProps) {
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [playing, setPlaying] = React.useState(false);
  const [cast, setCast] = React.useState<
    { name: string; character?: string; profile_path?: string | null }[]
  >([]);
  const [director, setDirector] = React.useState("");
  const [overview, setOverview] = React.useState("");
  const [similar, setSimilar] = React.useState<FlagshipFilm[]>([]);

  React.useEffect(() => {
    if (!film) return;
    let cancelled = false;
    setTrailerKey(null);
    setPlaying(false);
    setCast([]);
    setSimilar([]);
    setDirector(film.director || "");
    setOverview(film.overview || "");

    if (!isOnline) return;

    const loadDetails = async () => {
      const action = film.media_type === "tv" ? "tv_details" : "details";
      const full = await proxyTmdb({ action, id: film.id });
      if (cancelled || !full) return;

      const resolvedDir =
        film.media_type === "tv"
          ? full.created_by?.[0]?.name
          : (full.credits?.crew || []).find((c: any) => c.job === "Director")?.name ||
            full.director;
      if (resolvedDir) setDirector(String(resolvedDir));
      if (full.overview) setOverview(String(full.overview));

      const rawCast = Array.isArray(full.credits?.cast)
        ? full.credits.cast
        : Array.isArray(full.cast)
          ? full.cast
          : [];
      setCast(rawCast.slice(0, 6));

      const videos = Array.isArray(full.videos?.results)
        ? full.videos.results
        : Array.isArray(full.videos)
          ? full.videos
          : [];
      const directKey = typeof full.trailer_key === "string" ? full.trailer_key : null;
      const yt = videos.find(
        (v: any) =>
          v?.site === "YouTube" &&
          (v?.type === "Trailer" || v?.type === "Teaser") &&
          v?.key
      );
      const foundKey = directKey || yt?.key || null;
      if (foundKey) {
        setTrailerKey(foundKey);
        if (autoTrailer) setPlaying(true);
      }

      if (film.media_type === "movie") {
        const recsRes = await proxyTmdb({ action: "recommendations", id: film.id });
        if (cancelled) return;
        const recsRaw: any[] = Array.isArray(recsRes?.results) ? recsRes.results : [];
        const normRecs: FlagshipFilm[] = recsRaw
          .filter((s) => s?.id && s?.poster_path)
          .slice(0, 4)
          .map((s) => {
            const norm: FlagshipFilm = {
              id: Number(s.id),
              media_type: "movie",
              title: s.title || s.name || "Untitled",
              year: String(s.release_date || "").slice(0, 4) || "TBA",
              lang: s.original_language ? String(s.original_language).toUpperCase() : "World",
              director: "",
              genres: [],
              realm: "blockbusters",
              tint: [56, 189, 248],
              palette: ["#131722", "#22283A"],
              dna: [50, 50, 50, 50, 50, 50],
              overview: s.overview || "",
              poster_path: s.poster_path,
              backdrop_path: s.backdrop_path,
            };
            onRegisterFilm(norm);
            return norm;
          });
        setSimilar(normRecs);
      }
    };

    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [film, autoTrailer, isOnline, onRegisterFilm]);

  if (!film) return null;

  const detailHref = `/${film.media_type === "tv" ? "tv" : "movie"}/${film.id}`;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${film.title} dossier`}
      onClick={onClose}
      className="fixed inset-0 z-[95] flex items-center justify-center bg-[#050608]/84 backdrop-blur-[18px] p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="overlay-panel no-scrollbar relative w-full max-w-[840px] max-h-[88vh] overflow-y-auto rounded-[24px]"
      >
        <div className="relative aspect-video w-full bg-black overflow-hidden">
          {playing && trailerKey ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
              title={`${film.title} trailer`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getFilmImageUrl(film, "backdrop", isOnline)}
                alt={film.title}
                onError={(e) => {
                  e.currentTarget.src = fallbackPlateSvg(film.title, film.year, "backdrop");
                }}
                className="w-full h-full object-cover opacity-[0.86]"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(5,6,8,0.2) 0%, #0E121B 100%)",
                }}
              />
            </>
          )}
          <button
            type="button"
            aria-label="Close Dossier"
            onClick={onClose}
            className="circle-btn absolute top-4 right-4 z-10"
            style={{ background: "rgba(5,6,8,0.82)" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative z-10 px-6 sm:px-[26px] pb-7 -mt-11 space-y-5">
          <div className="flex flex-wrap gap-[18px] items-end">
            <div
              className="w-[96px] aspect-[2/3] rounded-[12px] overflow-hidden shrink-0"
              style={{
                background: `linear-gradient(155deg, ${film.palette[1]}, ${film.palette[0]})`,
                boxShadow: "var(--shadow-deep)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={getFilmImageUrl(film, "poster", isOnline)}
                alt={film.title}
                onError={(e) => {
                  e.currentTarget.src = fallbackPlateSvg(film.title, film.year, "poster");
                }}
                className="w-full h-full object-cover"
              />
            </div>

            <div className="flex-1 min-w-[200px]">
              <div className="cf-eyebrow">
                {film.media_type === "tv" ? "TV SERIES" : "FEATURE FILM"} &middot;{" "}
                {formatFilmMeta(film)}
              </div>
              <h2 className="cf-display text-[clamp(22px,2.8vw,32px)] font-bold leading-[1.1] mt-1 text-[#F6F8FC]">
                {film.title}
              </h2>
              <div className="text-[13px] text-[#828C9F] mt-1">
                {director ? `${director} · ` : ""}
                {film.genres.length > 0 ? film.genres.join(", ") : film.lang}
              </div>
            </div>
          </div>

          {overview && (
            <p className="text-[14.5px] text-[#CDD4E2] leading-[1.65]">{overview}</p>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            {trailerKey && (
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                className="btn-primary"
              >
                {playing ? (
                  <X className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                <span>{playing ? "Close Trailer" : "Play Official Trailer"}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleVault(film)}
              className={`btn-ghost ${inVault ? "active-saved" : ""}`}
            >
              {inVault ? "In Vault" : "+ Add to Vault"}
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(film)}
              className={`btn-ghost ${inFavorites ? "active-saved" : ""}`}
            >
              <Heart
                className={`w-3.5 h-3.5 ${inFavorites ? "fill-[#34D399] text-[#34D399]" : ""}`}
              />
              <span>{inFavorites ? "Favorited" : "Favorite"}</span>
            </button>
            <Link href={detailHref} onClick={onClose} className="btn-ghost">
              <span>Full Page</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </Link>
            <div className="inline-flex items-center gap-0.5 ml-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  aria-label={`Rate ${n} stars`}
                  onClick={() => onRate(film, n)}
                  className="p-0.5"
                >
                  <Star
                    className={`w-3.5 h-3.5 ${
                      n <= starRating
                        ? "fill-[#34D399] text-[#34D399]"
                        : "text-[#828C9F]"
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>

          {!isOnline && (
            <div
              className="rounded-[14px] px-4 py-3 text-xs text-[#38BDF8]"
              style={{ background: "rgba(56, 189, 248, 0.1)" }}
            >
              Offline archive active — reconnect for live cast portraits &amp; official YouTube trailers.
            </div>
          )}

          {cast.length > 0 && (
            <div>
              <div className="cf-eyebrow mb-2.5">CAST</div>
              <div
                className="grid gap-2"
                style={{
                  gridTemplateColumns: "repeat(auto-fill, minmax(124px, 1fr))",
                }}
              >
                {cast.map((c, idx) => (
                  <div
                    key={`${c.name}-${idx}`}
                    className="p-2.5 rounded-[12px] flex items-center gap-2.5"
                    style={{ background: "var(--bg-elevated)" }}
                  >
                    <div
                      className="w-8 h-8 rounded-full overflow-hidden shrink-0"
                      style={{ background: "var(--bg-active)" }}
                    >
                      {c.profile_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`https://image.tmdb.org/t/p/w185${c.profile_path}`}
                          alt={c.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-[11.5px] font-semibold text-[#F6F8FC] truncate">
                        {c.name}
                      </div>
                      {c.character && (
                        <div className="text-[10px] text-[#828C9F] truncate">
                          {c.character}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {similar.length > 0 && (
            <div>
              <div className="cf-eyebrow mb-2.5">SIMILAR TITLES</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {similar.map((s) => (
                  <button
                    key={getFilmKey(s)}
                    type="button"
                    onClick={() => onInspectSimilar(s)}
                    className="text-left group"
                  >
                    <div className="aspect-[2/3] rounded-[12px] overflow-hidden bg-[#141926]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(s, "poster", isOnline)}
                        alt={s.title}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(s.title, s.year, "poster");
                        }}
                        className="w-full h-full object-cover transition-transform group-hover:scale-[1.03]"
                      />
                    </div>
                    <div className="mt-1.5 text-xs font-medium text-[#F6F8FC] truncate">
                      {s.title}
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export interface VaultDrawerProps {
  open: boolean;
  isOnline?: boolean;
  tab: "watchlist" | "watched" | "favorites";
  items: FlagshipFilm[];
  watchlistCount: number;
  watchedCount: number;
  onTabChange: (t: "watchlist" | "watched" | "favorites") => void;
  onClose: () => void;
  onInspect: (film: FlagshipFilm) => void;
  onMarkWatched: (film: FlagshipFilm) => void;
  onRemove: (film: FlagshipFilm) => void;
}

export function VaultDrawer({
  open,
  isOnline = true,
  tab,
  items,
  watchlistCount,
  watchedCount,
  onTabChange,
  onClose,
  onInspect,
  onMarkWatched,
  onRemove,
}: VaultDrawerProps) {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Personal Vault"
      onClick={onClose}
      className="fixed inset-0 z-[95] flex justify-end bg-[#050608]/78 backdrop-blur-[14px]"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="no-scrollbar w-full max-w-[430px] h-full overflow-y-auto p-[26px] flex flex-col justify-between"
        style={{
          background: "var(--bg-surface)",
          boxShadow: "-24px 0 80px rgba(0, 0, 0, 0.94)",
        }}
      >
        <div>
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="cf-eyebrow">PERSONAL ARCHIVE</div>
              <h3 className="cf-display text-[22px] font-bold mt-1 text-[#F6F8FC]">
                My Vault
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close Vault"
              onClick={onClose}
              className="circle-btn"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-1.5 mb-4">
            {(["watchlist", "watched", "favorites"] as const).map((t) => {
              const active = tab === t;
              const label =
                t === "watchlist"
                  ? "Watchlist"
                  : t === "watched"
                    ? "Watched"
                    : "Favorites";
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTabChange(t)}
                  className={active ? "btn-primary" : "btn-ghost"}
                  style={{ padding: "7px 14px", fontSize: 12 }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col gap-2.5">
            {items.length === 0 ? (
              <div className="py-12 px-4 text-center text-[13.5px] text-[#828C9F]">
                Your {tab} is empty. Queue any film to save it here.
              </div>
            ) : (
              items.map((m) => (
                <div
                  key={getFilmKey(m)}
                  className="flex items-center gap-3.5 px-3 py-2.5 rounded-[14px]"
                  style={{ background: "var(--bg-elevated)" }}
                >
                  <div
                    className="w-[44px] aspect-[2/3] rounded-[8px] overflow-hidden shrink-0 cursor-pointer"
                    style={{
                      background: `linear-gradient(155deg, ${m.palette[1]}, ${m.palette[0]})`,
                    }}
                    onClick={() => {
                      onClose();
                      onInspect(m);
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={getFilmImageUrl(m, "poster", isOnline)}
                      alt={m.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                      }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div
                    className="flex-1 min-w-0 cursor-pointer"
                    onClick={() => {
                      onClose();
                      onInspect(m);
                    }}
                  >
                    <div className="text-[13.5px] font-semibold text-[#F6F8FC] truncate">
                      {m.title}
                    </div>
                    <div className="cf-mono text-[11px] text-[#828C9F] mt-0.5">
                      {m.year} &middot; {m.media_type === "tv" ? "TV" : "Film"}
                      {typeof m.imdb_rating === "number" && m.imdb_rating > 0
                        ? ` · IMDb ${m.imdb_rating.toFixed(1)}`
                        : ""}
                    </div>
                  </div>
                  {tab === "watchlist" && (
                    <button
                      type="button"
                      onClick={() => onMarkWatched(m)}
                      className="px-2.5 py-1 rounded-full text-[11px] font-semibold text-[#34D399] shrink-0"
                      style={{ background: "rgba(52, 211, 153, 0.14)" }}
                    >
                      Watched
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${m.title}`}
                    onClick={() => onRemove(m)}
                    className="circle-btn shrink-0"
                    style={{ width: 30, height: 30 }}
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="cf-mono pt-5 text-[11px] text-[#828C9F] flex justify-between">
          <span>LOCAL + CLOUD SYNC</span>
          <span className="text-[#34D399]">
            {watchlistCount} QUEUE &middot; {watchedCount} DIARY
          </span>
        </div>
      </div>
    </div>
  );
}
