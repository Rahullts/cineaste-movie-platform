"use client";

import * as React from "react";
import { Film, X } from "lucide-react";

interface TrailerModalProps {
  isOpen: boolean;
  onClose: () => void;
  trailerKey?: string | null;
  movieTitle: string;
}

/**
 * Native top-layer <dialog> trailer player using `showModal()`,
 * `closedby="any"` + pointerdown/up bounds fallback for light-dismiss.
 */
export function TrailerModal({
  isOpen,
  onClose,
  trailerKey,
  movieTitle,
}: TrailerModalProps) {
  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const pointerDownInsideRef = React.useRef(false);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch {
          // Ignore invalid state errors if already open
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  React.useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleDialogClose = () => {
      onClose();
    };
    dialog.addEventListener("close", handleDialogClose);
    return () => dialog.removeEventListener("close", handleDialogClose);
  }, [onClose]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    pointerDownInsideRef.current = inside;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDialogElement>) => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;
    const rect = dialog.getBoundingClientRect();
    const inside =
      e.clientX >= rect.left &&
      e.clientX <= rect.right &&
      e.clientY >= rect.top &&
      e.clientY <= rect.bottom;
    if (!pointerDownInsideRef.current && !inside && e.target === dialog) {
      dialog.close();
    }
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as Record<string, string>)}
      aria-labelledby="trailer-dialog-title"
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      className="m-auto w-[min(92vw,960px)] max-w-4xl rounded-2xl bg-[#101715] text-[#E9E7DE] border border-[rgba(233,231,222,0.14)] p-0 overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.75)] backdrop:bg-[#090C0D]/80 backdrop:backdrop-blur-md"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-[rgba(233,231,222,0.09)] bg-[#171F1C]">
        <div className="flex items-center gap-2.5 min-w-0">
          <Film className="w-4 h-4 text-[#35D18A] shrink-0" />
          <h3
            id="trailer-dialog-title"
            className="font-heading text-sm sm:text-base font-semibold truncate text-[#E9E7DE]"
          >
            {movieTitle} — Official Trailer
          </h3>
        </div>
        <button
          type="button"
          onClick={() => dialogRef.current?.close()}
          aria-label="Close trailer modal"
          className="w-9 h-9 rounded-lg bg-[#101715] hover:bg-[#090C0D] text-[#A6B2A8] hover:text-[#E9E7DE] border border-[rgba(233,231,222,0.09)] grid place-items-center transition-colors cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="aspect-video w-full bg-[#090C0D] relative">
        {isOpen && trailerKey ? (
          <iframe
            src={`https://www.youtube.com/embed/${trailerKey}?autoplay=1&rel=0`}
            title={`${movieTitle} Trailer`}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-[#A6B2A8] space-y-2">
            <Film className="w-10 h-10 opacity-30" />
            <p className="text-sm font-semibold text-[#E9E7DE]">
              Trailer Not Available
            </p>
            <p className="text-xs max-w-sm">
              No official streaming trailer was provided for {movieTitle} in TMDB video records.
            </p>
          </div>
        )}
      </div>
    </dialog>
  );
}
