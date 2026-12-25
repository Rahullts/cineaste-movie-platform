"use client";

import * as React from "react";
import Link from "next/link";
import { AlertCircle, ArrowUpRight, Mic, Play, Search, X } from "lucide-react";
import { useVoiceSearch, VOICE_LANGUAGE_OPTIONS } from "@/lib/use-voice-search";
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
  onClose,
  onInspect,
  onRegisterFilm,
  onToast,
}: CommandSearchModalProps) {
  const [query, setQuery] = React.useState("");
  const [results, setResults] = React.useState<FlagshipFilm[]>([]);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  const voice = useVoiceSearch({
    onTranscript: (spoken) => setQuery(spoken),
    onFinalTranscript: (spoken) => setQuery(spoken),
  });

  React.useEffect(() => {
    if (open) {
      window.setTimeout(() => inputRef.current?.focus(), 60);
    } else {
      voice.stopVoice();
    }
  }, [open, voice.stopVoice]);

  React.useEffect(() => {
    if (!open) return;
    const clean = query.trim();
    if (!clean) {
      setResults(catalog.slice(0, 6));
      return;
    }

    const localHits = catalog
      .filter((m) =>
        `${m.title} ${m.director} ${m.lang} ${m.genres.join(" ")}`
          .toLowerCase()
          .includes(clean.toLowerCase())
      )
      .slice(0, 6);

    setResults(localHits);
    if (!isOnline) return;

    const timer = window.setTimeout(async () => {
      const data =
        (await proxyTmdb({ action: "multi_search", query: clean })) ||
        (await proxyTmdb({ action: "search", query: clean }));
      const raw: any[] = Array.isArray(data?.results) ? data.results : [];
      const mapped: FlagshipFilm[] = raw
        .filter(
          (r) =>
            (r.media_type === "movie" || r.media_type === "tv" || !r.media_type) &&
            (r.title || r.name)
        )
        .slice(0, 7)
        .map((r) => {
          const mediaType: "movie" | "tv" = r.media_type === "tv" ? "tv" : "movie";
          const film: FlagshipFilm = {
            id: Number(r.id || r.tmdb_id),
            media_type: mediaType,
            title: String(r.title || r.name || "Untitled"),
            year: String(r.release_date || r.first_air_date || "").slice(0, 4) || "TBA",
            lang: r.original_language ? String(r.original_language).toUpperCase() : "World",
            director: mediaType === "tv" ? "TV Series" : "Feature Film",
            genres: [],
            realm: mediaType === "tv" ? "series" : "blockbusters",
            tint: [229, 72, 77],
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
      if (mapped.length > 0) setResults(mapped);
    }, 220);

    return () => window.clearTimeout(timer);
  }, [open, query, isOnline, catalog, onRegisterFilm]);

  if (!open) return null;

  return (
    <div
      className="fl-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Search"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fl-overlay-panel" style={{ maxWidth: 620, padding: 22 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 12,
            padding: "12px 16px",
            borderRadius: 8,
            background: "#151923",
          }}
        >
          <Search style={{ width: 17, height: 17, color: "#E5484D", flexShrink: 0 }} />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              voice.clearVoiceFeedback();
            }}
            placeholder={
              voice.isListening ? "Listening..." : "Search any movie or series..."
            }
            style={{
              flex: 1,
              fontSize: 14.5,
              color: "#F5F5F7",
              background: "transparent",
              outline: "none",
            }}
          />
          <button
            type="button"
            onClick={voice.toggleVoice}
            aria-label={voice.isListening ? "Stop voice search" : "Voice Search"}
            aria-pressed={voice.isListening}
            className="fl-icon-btn"
            style={
              voice.isListening
                ? {
                    background: "#E5484D",
                    color: "#FFFFFF",
                    borderRadius: 999,
                  }
                : undefined
            }
          >
            <Mic style={{ width: 14, height: 14 }} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Search"
            className="fl-icon-btn"
          >
            <X style={{ width: 15, height: 15 }} />
          </button>
        </div>

        {(voice.isListening || voice.voiceError || voice.voiceStatusText) && (
          <div style={{ marginTop: 10, display: "grid", gap: 8 }}>
            {(voice.voiceError || voice.voiceStatusText) && (
              <div
                role="status"
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 10,
                  padding: "9px 12px",
                  borderRadius: 8,
                  fontSize: 11.5,
                  lineHeight: 1.45,
                  background: voice.voiceError
                    ? "rgba(229, 72, 77, 0.16)"
                    : "rgba(245, 245, 247, 0.08)",
                  color: voice.voiceError ? "#FFB4B7" : "#F5F5F7",
                }}
              >
                <span style={{ display: "flex", alignItems: "flex-start", gap: 6, minWidth: 0 }}>
                  {voice.voiceError && (
                    <AlertCircle style={{ width: 14, height: 14, flexShrink: 0, marginTop: 2 }} />
                  )}
                  <span>{voice.voiceError || voice.voiceStatusText}</span>
                </span>
                <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                  {voice.needsMicPermission && (
                    <button
                      type="button"
                      onClick={voice.requestMicPermission}
                      style={{
                        padding: "3px 10px",
                        borderRadius: 999,
                        background: "#F5F5F7",
                        color: "#050608",
                        fontSize: 10.5,
                        fontWeight: 700,
                        cursor: "pointer",
                      }}
                    >
                      Allow Mic
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={voice.clearVoiceFeedback}
                    aria-label="Dismiss voice notice"
                    style={{ opacity: 0.75, cursor: "pointer", background: "transparent", color: "inherit" }}
                  >
                    <X style={{ width: 13, height: 13 }} />
                  </button>
                </div>
              </div>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
              <span
                className="fl-mono"
                style={{ fontSize: 9.5, letterSpacing: "0.1em", color: "#7F8696", textTransform: "uppercase" }}
              >
                Mic Lang
              </span>
              {VOICE_LANGUAGE_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => voice.setVoiceLang(opt.code)}
                  style={{
                    padding: "3px 9px",
                    borderRadius: 999,
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    background: voice.voiceLang === opt.code ? "#F5F5F7" : "#151923",
                    color: voice.voiceLang === opt.code ? "#050608" : "#C8CDD8",
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          className="fl-no-scrollbar"
          style={{
            marginTop: 12,
            display: "grid",
            gap: 8,
            maxHeight: "56vh",
            overflowY: "auto",
          }}
        >
          {results.length === 0 ? (
            <div
              style={{
                padding: 24,
                textAlign: "center",
                fontSize: 13,
                color: "#7F8696",
              }}
            >
              No matching films found.
            </div>
          ) : (
            results.map((f) => {
              const p = getFilmImageUrl(f, "poster", isOnline, false);
              return (
                <button
                  key={getFilmKey(f)}
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspect(f);
                  }}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "9px 12px",
                    borderRadius: 8,
                    background: "#151923",
                    textAlign: "left",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      width: 36,
                      aspectRatio: "2 / 3",
                      borderRadius: 4,
                      overflow: "hidden",
                      flexShrink: 0,
                      background: "#1D2230",
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p}
                      alt={f.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(f.title, f.year, "poster", false);
                      }}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: "#F5F5F7",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {f.title}
                    </div>
                    <div
                      className="fl-mono"
                      style={{ fontSize: 11, color: "#7F8696", marginTop: 2 }}
                    >
                      {f.year} · {f.media_type === "tv" ? "TV" : "Film"}
                      {typeof f.imdb_rating === "number" && f.imdb_rating > 0
                        ? ` · IMDb ${f.imdb_rating.toFixed(1)}/10`
                        : ""}
                    </div>
                  </div>
                  <span style={{ fontSize: 11.5, fontWeight: 600, color: "#C8CDD8" }}>
                    Open →
                  </span>
                </button>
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
  autoPlayTrailer?: boolean;
  isOnline: boolean;
  inVault: boolean;
  onClose: () => void;
  onToggleVault: (film: FlagshipFilm) => void;
  onToast: (msg: string) => void;
}

export function DossierModal({
  film,
  autoPlayTrailer = false,
  isOnline,
  inVault,
  onClose,
  onToggleVault,
  onToast,
}: DossierModalProps) {
  const [trailerKey, setTrailerKey] = React.useState<string | null>(null);
  const [showTrailer, setShowTrailer] = React.useState(false);
  const [cast, setCast] = React.useState<
    Array<{ id: number; name: string; character?: string; profile_path?: string | null }>
  >([]);

  React.useEffect(() => {
    setTrailerKey(null);
    setShowTrailer(false);
    setCast([]);
    if (!film || !isOnline) return;
    let cancelled = false;

    const loadDetails = async () => {
      const d = await proxyTmdb({
        action: film.media_type === "tv" ? "tv_details" : "details",
        id: film.id,
      });
      if (cancelled || !d) return;
      const videos: any[] = Array.isArray(d.videos?.results)
        ? d.videos.results
        : Array.isArray(d.videos)
          ? d.videos
          : [];
      const yt = videos.find(
        (v) =>
          (v.site === "YouTube" || !v.site) &&
          (v.type === "Trailer" || v.type === "Teaser") &&
          v.key
      );
      if (yt?.key) {
        setTrailerKey(String(yt.key));
        if (autoPlayTrailer) setShowTrailer(true);
      }
      const cList: any[] = Array.isArray(d.credits?.cast)
        ? d.credits.cast
        : Array.isArray(d.cast)
          ? d.cast
          : [];
      setCast(cList.slice(0, 6));
    };

    void loadDetails();
    return () => {
      cancelled = true;
    };
  }, [film, isOnline, autoPlayTrailer]);

  if (!film) return null;

  const bg = getFilmImageUrl(film, "backdrop", isOnline);
  const poster = getFilmImageUrl(film, "poster", isOnline, false);
  const detailHref = `/${film.media_type === "tv" ? "tv" : "movie"}/${film.id}`;

  return (
    <div
      className="fl-overlay-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Film Dossier"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="fl-overlay-panel fl-no-scrollbar"
        style={{ maxWidth: 840, overflow: "hidden" }}
      >
        <div
          style={{
            position: "relative",
            aspectRatio: "16 / 9",
            background: "#000",
            overflow: "hidden",
          }}
        >
          {showTrailer && trailerKey ? (
            <iframe
              src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1`}
              title={`${film.title} Trailer`}
              allow="autoplay; encrypted-media"
              allowFullScreen
              style={{ width: "100%", height: "100%", border: 0 }}
            />
          ) : (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={bg}
                alt={film.title}
                onError={(e) => {
                  e.currentTarget.src = fallbackPlateSvg(film.title, film.year, "backdrop");
                }}
                style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.86 }}
              />
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  background: "linear-gradient(180deg, rgba(5,6,8,0.2) 0%, #0E1118 100%)",
                }}
              />
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="fl-icon-btn"
            style={{
              position: "absolute",
              top: 16,
              right: 16,
              zIndex: 5,
              background: "rgba(5,6,8,0.82)",
              borderRadius: 6,
            }}
          >
            <X style={{ width: 17, height: 17 }} />
          </button>
        </div>

        <div style={{ padding: "22px 26px 28px", marginTop: -44, position: "relative", zIndex: 2 }}>
          <div style={{ display: "flex", gap: 18, alignItems: "flex-end", flexWrap: "wrap" }}>
            <div
              style={{
                width: 96,
                aspectRatio: "2 / 3",
                borderRadius: 8,
                overflow: "hidden",
                flexShrink: 0,
                background: `linear-gradient(155deg, ${film.palette[1]}, ${film.palette[0]})`,
                boxShadow: "0 42px 108px -20px rgba(0,0,0,0.96)",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={poster}
                alt={film.title}
                onError={(e) => {
                  e.currentTarget.src = fallbackPlateSvg(film.title, film.year, "poster", false);
                }}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <div style={{ flex: 1, minWidth: 200 }}>
              <div className="fl-eyebrow">
                {film.media_type === "tv" ? "TV SERIES" : "FEATURE FILM"} · {formatFilmMeta(film)}
              </div>
              <h2
                className="fl-display"
                style={{ fontSize: "clamp(22px, 2.8vw, 32px)", fontWeight: 700, marginTop: 4 }}
              >
                {film.title}
              </h2>
              <div style={{ fontSize: 13, color: "#7F8696", marginTop: 3 }}>
                {film.director}
                {film.genres.length > 0 ? ` · ${film.genres.join(", ")}` : ""}
              </div>
            </div>
          </div>

          <p style={{ marginTop: 16, fontSize: 14.5, color: "#C8CDD8", lineHeight: 1.65 }}>
            {film.overview || "Explore full credits, cast, and streaming availability."}
          </p>

          <div style={{ marginTop: 18, display: "flex", flexWrap: "wrap", gap: 10 }}>
            <button
              type="button"
              onClick={() => {
                if (trailerKey) setShowTrailer(true);
                else onToast("No official YouTube trailer found on TMDB");
              }}
              className="fl-btn-primary"
            >
              <Play style={{ width: 14, height: 14, fill: "currentColor" }} />
              <span>Play Official Trailer</span>
            </button>
            <button
              type="button"
              onClick={() => onToggleVault(film)}
              className={`fl-btn-float ${inVault ? "is-saved" : ""}`}
            >
              {inVault ? "In Watchlist" : "+ Watchlist"}
            </button>
            <Link href={detailHref} className="fl-btn-float" style={{ textDecoration: "none" }}>
              <span>Full Page</span>
              <ArrowUpRight style={{ width: 14, height: 14 }} />
            </Link>
          </div>

          {cast.length > 0 && (
            <div style={{ marginTop: 22 }}>
              <div className="fl-eyebrow" style={{ marginBottom: 10 }}>
                CAST
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fill, minmax(124px, 1fr))",
                  gap: 8,
                }}
              >
                {cast.map((c) => (
                  <div
                    key={c.id}
                    style={{
                      padding: 9,
                      borderRadius: 8,
                      background: "#151923",
                      display: "flex",
                      alignItems: "center",
                      gap: 9,
                    }}
                  >
                    <div
                      style={{
                        width: 32,
                        height: 32,
                        borderRadius: 6,
                        overflow: "hidden",
                        flexShrink: 0,
                        background: "#1D2230",
                      }}
                    >
                      {c.profile_path && isOnline ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={`https://image.tmdb.org/t/p/w185${c.profile_path}`}
                          alt={c.name}
                          style={{ width: "100%", height: "100%", objectFit: "cover" }}
                        />
                      ) : null}
                    </div>
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: 11.5,
                          fontWeight: 600,
                          color: "#F5F5F7",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {c.name}
                      </div>
                      <div
                        style={{
                          fontSize: 10,
                          color: "#7F8696",
                          whiteSpace: "nowrap",
                          overflow: "hidden",
                          textOverflow: "ellipsis",
                        }}
                      >
                        {c.character || ""}
                      </div>
                    </div>
                  </div>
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
  isOnline: boolean;
  items: FlagshipFilm[];
  onClose: () => void;
  onInspect: (film: FlagshipFilm) => void;
  onRemove: (film: FlagshipFilm) => void;
}

export function VaultDrawer({
  open,
  isOnline,
  items,
  onClose,
  onInspect,
  onRemove,
}: VaultDrawerProps) {
  if (!open) return null;

  return (
    <div
      className="fl-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Watchlist Vault"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fl-drawer-panel fl-no-scrollbar">
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            marginBottom: 22,
          }}
        >
          <div>
            <div className="fl-eyebrow">SECOND BRAIN</div>
            <h3 className="fl-display" style={{ fontSize: 22, fontWeight: 700, marginTop: 4 }}>
              My Watchlist
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Watchlist"
            className="fl-icon-btn"
          >
            <X style={{ width: 17, height: 17 }} />
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {items.length === 0 ? (
            <div
              style={{
                padding: "48px 16px",
                textAlign: "center",
                color: "#7F8696",
                fontSize: 13.5,
              }}
            >
              Your Watchlist is empty. Save any film to keep it here.
            </div>
          ) : (
            items.map((f) => {
              const p = getFilmImageUrl(f, "poster", isOnline, false);
              return (
                <div
                  key={getFilmKey(f)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 14,
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "#151923",
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      aspectRatio: "2 / 3",
                      borderRadius: 6,
                      overflow: "hidden",
                      flexShrink: 0,
                      background: `linear-gradient(155deg, ${f.palette[1]}, ${f.palette[0]})`,
                    }}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p}
                      alt={f.title}
                      onError={(e) => {
                        e.currentTarget.src = fallbackPlateSvg(f.title, f.year, "poster", false);
                      }}
                      style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                    />
                  </div>
                  <div
                    style={{ flex: 1, minWidth: 0, cursor: "pointer" }}
                    onClick={() => {
                      onClose();
                      onInspect(f);
                    }}
                  >
                    <div
                      style={{
                        fontSize: 13.5,
                        fontWeight: 600,
                        color: "#F5F5F7",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                      }}
                    >
                      {f.title}
                    </div>
                    <div
                      className="fl-mono"
                      style={{ fontSize: 11, color: "#7F8696", marginTop: 2 }}
                    >
                      {f.year}
                      {typeof f.imdb_rating === "number" && f.imdb_rating > 0
                        ? ` · IMDb ${f.imdb_rating.toFixed(1)}/10`
                        : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onRemove(f)}
                    aria-label={`Remove ${f.title}`}
                    className="fl-icon-btn"
                  >
                    <X style={{ width: 14, height: 14 }} />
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
