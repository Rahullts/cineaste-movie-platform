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
      window.setTimeout(() => inputRef.current?.focus(), 40);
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

    const t = window.setTimeout(async () => {
      const data =
        (await proxyTmdb({ action: "multi_search", query: clean })) ||
        (await proxyTmdb({ action: "search", query: clean }));
      const raw: any[] = Array.isArray(data?.results) ? data.results : [];
      const mapped: FlagshipFilm[] = raw
        .filter((r) => (r.media_type === "movie" || r.media_type === "tv" || !r.media_type) && (r.poster_path || r.title || r.name))
        .slice(0, 6)
        .map((r) => {
          const mediaType: "movie" | "tv" = r.media_type === "tv" ? "tv" : "movie";
          const film: FlagshipFilm = {
            id: Number(r.id || r.tmdb_id),
            media_type: mediaType,
            title: r.title || r.name || "Untitled",
            year: String(r.release_date || r.first_air_date || "").slice(0, 4) || "TBA",
            lang: r.original_language ? String(r.original_language).toUpperCase() : "World",
            director: "",
            genres: [],
            rgb: [216, 190, 148],
            realms: [],
            overview: r.overview || "",
            poster_path: r.poster_path || null,
            backdrop_path: r.backdrop_path || null,
          };
          onRegisterFilm(film);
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
    setListening(true);
    if (!SR) {
      window.setTimeout(() => {
        setListening(false);
        setQuery("Interstellar");
        onToast('Voice preview: "Interstellar"');
      }, 950);
      return;
    }
    try {
      const rec = new SR();
      rec.lang = "en-US";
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
      className="fixed inset-0 z-[100] flex items-start justify-center bg-black/80 backdrop-blur-md px-4 pt-20"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="smoked-glass-strong w-full max-w-[660px] rounded-[26px] p-5"
      >
        <div className="flex items-center gap-3">
          <Search className="w-[18px] h-[18px] text-[#D8BE94] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              isOnline
                ? "Search any movie or TV series live on TMDB..."
                : "Search offline curated archive (24 titles)..."
            }
            className="flex-1 bg-transparent text-[15px] text-[#F5F2EB] placeholder:text-[#8E897F] outline-none"
          />
          <button
            type="button"
            aria-label="Voice Search"
            onClick={handleVoice}
            className="pill-glass w-9 h-9 rounded-full inline-flex items-center justify-center text-[#F5F2EB] shrink-0"
          >
            <Mic className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Close Search"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center text-[#8E897F] hover:text-[#F5F2EB] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {listening && (
          <div className="flex items-center justify-center gap-1.5 py-4">
            {[12, 22, 30, 18, 34, 24, 28, 16, 12].map((h, i) => (
              <span
                key={i}
                className="cf-voice-bar"
                style={{ height: `${h}px`, animationDelay: `${i * 0.08}s` }}
              />
            ))}
            <span className="cf-mono ml-2.5 text-[11px] tracking-[0.16em] text-[#D8BE94]">
              LISTENING...
            </span>
          </div>
        )}

        <div className="no-scrollbar mt-4 grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-[380px] overflow-y-auto">
          {results.length === 0 ? (
            <div className="sm:col-span-2 py-8 text-center text-sm text-[#8E897F]">
              No matches found.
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
                  className="pill-glass flex items-center gap-2.5 p-2 rounded-[14px] cursor-pointer"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(m, "poster", isOnline)}
                    alt={m.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                    }}
                    className="w-[38px] aspect-[2/3] rounded-[8px] object-cover shrink-0 bg-[#11131A]"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="cf-display text-[13px] font-semibold text-[#F5F2EB] truncate">
                      {m.title}
                    </div>
                    <div className="cf-mono text-[10.5px] text-[#8E897F] truncate">
                      {m.media_type === "tv" ? "TV" : "FILM"} &middot; {m.year}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVault(m);
                    }}
                    className="pill-glass px-2.5 py-1 rounded-full text-[10.5px] text-[#D8BE94] shrink-0"
                  >
                    {inV ? "Queued" : "+ Queue"}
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
  const [cast, setCast] = React.useState<{ name: string; profile_path?: string | null }[]>([]);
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
      setCast(rawCast.slice(0, 8));

      const videos = Array.isArray(full.videos?.results)
        ? full.videos.results
        : Array.isArray(full.videos)
          ? full.videos
          : [];
      const directKey = typeof full.trailer_key === "string" ? full.trailer_key : null;
      const yt = videos.find(
        (v: any) => v?.site === "YouTube" && (v?.type === "Trailer" || v?.type === "Teaser") && v?.key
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
              rgb: [216, 190, 148],
              realms: [],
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
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="smoked-glass-strong no-scrollbar relative w-full max-w-[800px] max-h-[90vh] overflow-y-auto rounded-[26px]"
      >
        <button
          type="button"
          aria-label="Close Dossier"
          onClick={onClose}
          className="absolute top-4 right-4 z-20 w-9 h-9 rounded-full bg-[#040507]/80 inline-flex items-center justify-center text-[#F5F2EB] hover:bg-[#181B24]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="relative aspect-video w-full bg-[#040507] overflow-hidden">
          {playing && trailerKey ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
              title={`${film.title} trailer`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="absolute inset-0 w-full h-full border-0"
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
                className="w-full h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: "linear-gradient(180deg, rgba(4,5,7,0.12) 0%, rgba(10,11,15,0.98) 100%)",
                }}
              />
            </>
          )}
        </div>

        <div className="relative z-10 px-6 sm:px-7 pb-8 -mt-12 space-y-5">
          <div className="flex flex-wrap gap-5 items-end">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={getFilmImageUrl(film, "poster", isOnline)}
              alt={film.title}
              onError={(e) => {
                e.currentTarget.src = fallbackPlateSvg(film.title, film.year, "poster");
              }}
              className="w-[108px] sm:w-[118px] aspect-[2/3] rounded-[16px] object-cover shadow-[0_24px_50px_rgba(0,0,0,0.9)] bg-[#11131A]"
            />
            <div className="flex-1 min-w-[220px]">
              <div className="cf-mono text-[11px] text-[#8E897F] tracking-[0.14em]">
                {formatFilmMeta(film)}
                {film.media_type === "tv"
                  ? " · TV SERIES"
                  : film.runtime
                    ? ` · ${film.runtime} MIN`
                    : ""}
              </div>
              <h3 className="cf-display mt-1.5 text-2xl sm:text-[28px] font-bold leading-[1.12] text-[#F5F2EB]">
                {film.title}
              </h3>
              {director && (
                <div className="mt-1 text-[13.5px] text-[#D8BE94]">
                  {film.media_type === "tv" ? "Created by " : "Directed by "}
                  {director}
                </div>
              )}
              {film.genres.length > 0 && (
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  {film.genres.map((g) => (
                    <span
                      key={g}
                      className="pill-glass px-2.5 py-1 rounded-full text-[11.5px] text-[#D0CBC0]"
                    >
                      {g}
                    </span>
                  ))}
                </div>
              )}

              <div className="mt-3.5 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => onToggleVault(film)}
                  className="btn-ivory px-4 py-2 text-xs"
                >
                  {inVault ? "In Watchlist" : "+ Save to Vault"}
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(film)}
                  className="pill-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs text-[#F5F2EB]"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${inFavorites ? "fill-[#D8BE94] text-[#D8BE94]" : ""}`}
                  />
                  <span>{inFavorites ? "Favorited" : "Favorite"}</span>
                </button>
                {trailerKey && (
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="pill-glass inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs text-[#D8BE94]"
                  >
                    {playing ? <X className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{playing ? "Close Trailer" : "Play Trailer"}</span>
                  </button>
                )}
                <Link
                  href={detailHref}
                  onClick={onClose}
                  className="pill-glass inline-flex items-center gap-1 px-3 py-2 rounded-full text-xs text-[#D0CBC0] hover:text-[#F5F2EB]"
                >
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
                        className={`w-3.5 h-3.5 ${n <= starRating ? "fill-[#D8BE94] text-[#D8BE94]" : "text-[#8E897F]"}`}
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {overview && (
            <p className="text-[15px] text-[#D0CBC0] leading-[1.68]">{overview}</p>
          )}

          {!isOnline && (
            <div className="pill-glass rounded-2xl px-4 py-3 text-xs text-[#D8BE94]">
              Offline mode active — showing saved metadata. Reconnect for live cast portraits &amp; trailers.
            </div>
          )}

          {cast.length > 0 && (
            <div>
              <div className="cf-eyebrow mb-3">PRINCIPAL CAST</div>
              <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
                {cast.map((c, idx) => (
                  <div key={`${c.name}-${idx}`} className="w-[78px] shrink-0 text-center">
                    <div className="w-[52px] h-[52px] mx-auto mb-1.5 rounded-full overflow-hidden bg-[#181B24]">
                      {c.profile_path && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`https://image.tmdb.org/t/p/w185${c.profile_path}`}
                          alt={c.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>
                    <div className="text-[11.5px] font-medium truncate text-[#F5F2EB]">
                      {c.name}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {similar.length > 0 && (
            <div>
              <div className="cf-eyebrow mb-3">SIMILAR RECOMMENDATIONS</div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {similar.map((s) => (
                  <button
                    key={getFilmKey(s)}
                    type="button"
                    onClick={() => onInspectSimilar(s)}
                    className="text-left group"
                  >
                    <div className="aspect-[2/3] rounded-[12px] overflow-hidden bg-[#11131A]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={getFilmImageUrl(s, "poster", isOnline)}
                        alt={s.title}
                        onError={(e) => {
                          e.currentTarget.src = fallbackPlateSvg(s.title, s.year, "poster");
                        }}
                        className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform"
                      />
                    </div>
                    <div className="mt-1.5 text-xs font-medium truncate text-[#F5F2EB]">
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
      aria-label="Personal Vault Drawer"
      onClick={onClose}
      className="fixed inset-0 z-[100] flex justify-end bg-black/80 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="smoked-glass-strong no-scrollbar w-full max-w-[420px] h-full p-7 flex flex-col justify-between overflow-y-auto"
      >
        <div>
          <div className="flex items-center justify-between mb-5">
            <div>
              <div className="cf-eyebrow">PERSONAL VAULT</div>
              <h3 className="cf-display mt-1 text-[22px] font-bold text-[#F5F2EB]">
                Your Cinema Archive
              </h3>
            </div>
            <button
              type="button"
              aria-label="Close Vault"
              onClick={onClose}
              className="text-[#8E897F] hover:text-[#F5F2EB]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex gap-1.5 mb-4">
            {(["watchlist", "watched", "favorites"] as const).map((t) => {
              const active = tab === t;
              const label =
                t === "watchlist" ? "Watchlist" : t === "watched" ? "Watched" : "Favorites";
              return (
                <button
                  key={t}
                  type="button"
                  onClick={() => onTabChange(t)}
                  className={
                    active
                      ? "btn-ivory px-3.5 py-1.5 text-xs"
                      : "pill-glass px-3.5 py-1.5 rounded-full text-xs text-[#D0CBC0]"
                  }
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="space-y-2.5">
            {items.length === 0 ? (
              <div className="py-10 text-center text-[13.5px] text-[#8E897F]">
                No titles in your {tab} yet.
              </div>
            ) : (
              items.map((m) => (
                <div
                  key={getFilmKey(m)}
                  className="pill-glass flex items-center gap-3 p-2.5 rounded-[16px]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={getFilmImageUrl(m, "poster", isOnline)}
                    alt={m.title}
                    onError={(e) => {
                      e.currentTarget.src = fallbackPlateSvg(m.title, m.year, "poster");
                    }}
                    onClick={() => {
                      onClose();
                      onInspect(m);
                    }}
                    className="w-[42px] aspect-[2/3] rounded-[8px] object-cover cursor-pointer bg-[#11131A]"
                  />
                  <div
                    onClick={() => {
                      onClose();
                      onInspect(m);
                    }}
                    className="flex-1 min-w-0 cursor-pointer"
                  >
                    <div className="cf-display text-[13.5px] font-semibold text-[#F5F2EB] truncate">
                      {m.title}
                    </div>
                    <div className="cf-mono text-[10.5px] text-[#8E897F]">
                      {m.year} &middot; {m.media_type === "tv" ? "TV" : "FILM"}
                    </div>
                  </div>
                  {tab === "watchlist" && (
                    <button
                      type="button"
                      onClick={() => onMarkWatched(m)}
                      className="pill-glass px-2.5 py-1 rounded-full text-[11px] text-[#D8BE94]"
                    >
                      Watched
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${m.title}`}
                    onClick={() => onRemove(m)}
                    className="p-1.5 text-[#8E897F] hover:text-[#F5F2EB]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="cf-mono pt-5 text-[11px] text-[#8E897F] flex justify-between">
          <span>LOCAL + CLOUD VAULT SYNC</span>
          <span className="text-[#D8BE94]">
            {watchlistCount} WATCHLIST &middot; {watchedCount} DIARY
          </span>
        </div>
      </div>
    </div>
  );
}
