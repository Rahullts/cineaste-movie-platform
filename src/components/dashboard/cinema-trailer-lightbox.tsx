"use client";

import * as React from "react";
import { X } from "lucide-react";
import type { Movie } from "@/types";

export interface CinemaTrailerLightboxProps {
  movie: Movie | null;
  trailerKey: string | null;
  isLoading: boolean;
  onClose: () => void;
}

/**
 * Borderless Full-Screen Cinema Trailer Lightbox shared by Band 01 & Band 02.
 * Plays official YouTube trailer resolved via /api/tmdb, or falls back to a
 * smooth 25-second 2D atmospheric canvas projection when no trailer is available.
 */
export function CinemaTrailerLightbox({
  movie,
  trailerKey,
  isLoading,
  onClose,
}: CinemaTrailerLightboxProps) {
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const progressRef = React.useRef<HTMLDivElement | null>(null);
  const timeRef = React.useRef<HTMLSpanElement | null>(null);

  React.useEffect(() => {
    if (!movie) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [movie, onClose]);

  React.useEffect(() => {
    if (!movie || trailerKey || isLoading) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const start = performance.now();
    let rafId = 0;
    const rain = Array.from({ length: 42 }, () => ({
      x: Math.random(),
      y: Math.random(),
      len: 0.03 + Math.random() * 0.05,
      spd: 0.35 + Math.random() * 0.45,
    }));
    const acts = ["I · OVERTURE", "II · TENSION", "III · RESOLUTION"];

    const draw = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(1, Math.round(rect.width * dpr));
      const targetH = Math.max(1, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const w = canvas.width;
      const h = canvas.height;
      const elapsed = reduced ? 4 : ((now - start) / 1000) % 25;
      const t = elapsed / 25;

      if (progressRef.current) progressRef.current.style.width = `${(t * 100).toFixed(1)}%`;
      if (timeRef.current) {
        timeRef.current.textContent = `00:${String(Math.floor(elapsed)).padStart(2, "0")} / 00:25`;
      }

      const panX = Math.sin(elapsed * 0.32) * w * 0.08;
      const grad = ctx.createRadialGradient(
        w * 0.65 + panX,
        h * 0.32,
        w * 0.04,
        w * 0.5,
        h * 0.5,
        w * 0.85
      );
      grad.addColorStop(0, "rgba(216,190,148,0.42)");
      grad.addColorStop(0.45, "#151822");
      grad.addColorStop(1, "#060709");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = "rgba(244,240,232,0.14)";
      ctx.lineWidth = Math.max(1, dpr * 0.8);
      for (const r of rain) {
        const ry = ((r.y + elapsed * r.spd) % 1) * h;
        const rx = r.x * w;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4 * dpr, ry + r.len * h);
        ctx.stroke();
      }

      const actIdx = Math.min(2, Math.floor(t * 3));
      ctx.fillStyle = "rgba(216,190,148,0.88)";
      ctx.font = `${Math.round(13 * dpr)}px ui-monospace, SFMono-Regular, monospace`;
      ctx.fillText(acts[actIdx], 32 * dpr, h - 42 * dpr);

      if (!reduced) rafId = window.requestAnimationFrame(draw);
    };

    rafId = window.requestAnimationFrame(draw);
    return () => window.cancelAnimationFrame(rafId);
  }, [movie, trailerKey, isLoading]);

  if (!movie) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${movie.title} Trailer Projection`}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-8"
      onClick={onClose}
    >
      <div className="absolute inset-0 bg-black/92 backdrop-blur-lg" />
      <div
        className="relative z-10 w-full max-w-5xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-3 gap-4">
          <div className="min-w-0">
            <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#D8BE94]">
              Full Projection
            </p>
            <p className="font-heading text-2xl sm:text-3xl font-bold tracking-tight text-[#F4F0E8] truncate">
              {movie.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Lightbox"
            className="ps-icon-btn h-10 w-10 text-[#F4F0E8] hover:bg-[#24293A] shrink-0"
            style={{ background: "#151822" }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className="relative aspect-video w-full overflow-hidden rounded-[18px] bg-black"
          style={{ boxShadow: "0 32px 84px -18px rgba(0,0,0,0.96)" }}
        >
          {isLoading ? (
            <div className="h-full w-full flex items-center justify-center bg-[#0E1016]">
              <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#A8A39A]">
                Cueing Projection…
              </span>
            </div>
          ) : trailerKey ? (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${trailerKey}?autoplay=1&rel=0`}
              title={`${movie.title} trailer`}
              allow="autoplay; encrypted-media; picture-in-picture"
              allowFullScreen
              className="h-full w-full border-0"
            />
          ) : (
            <>
              <canvas ref={canvasRef} className="h-full w-full block" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center gap-3">
                <span ref={timeRef} className="font-mono text-[10px] text-[#F4F0E8] tabular-nums">
                  00:00 / 00:25
                </span>
                <div
                  className="flex-1 h-[2px] rounded-full overflow-hidden"
                  style={{ background: "rgba(244,240,232,0.2)" }}
                >
                  <div
                    ref={progressRef}
                    className="h-full"
                    style={{ width: "0%", background: "#34D399" }}
                  />
                </div>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
