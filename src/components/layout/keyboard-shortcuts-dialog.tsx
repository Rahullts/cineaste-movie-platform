"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Keyboard, X } from "lucide-react";
import { KEYBOARD_SHORTCUTS } from "@/lib/constants";

export interface KeyboardShortcutsDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function KeyboardShortcutsDialog({
  isOpen,
  onClose,
}: KeyboardShortcutsDialogProps) {
  const router = useRouter();

  // Listen for global shortcut keys ('?', '/', and 'g' + letter)
  React.useEffect(() => {
    let gPressed = false;
    let gTimer: NodeJS.Timeout;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if (e.key === "?" && !isInput) {
        e.preventDefault();
        onClose(); // toggle or open
        return;
      }

      if (isInput || e.metaKey || e.ctrlKey || e.altKey) return;

      if (e.key === "/") {
        e.preventDefault();
        router.push("/discover");
        return;
      }

      if (e.key.toLowerCase() === "g") {
        gPressed = true;
        clearTimeout(gTimer);
        gTimer = setTimeout(() => {
          gPressed = false;
        }, 800);
        return;
      }

      if (gPressed) {
        const key = e.key.toLowerCase() as keyof typeof KEYBOARD_SHORTCUTS;
        const targetRoute = KEYBOARD_SHORTCUTS[key];
        if (targetRoute) {
          e.preventDefault();
          gPressed = false;
          clearTimeout(gTimer);
          router.push(targetRoute.to);
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      clearTimeout(gTimer);
    };
  }, [router, onClose]);

  React.useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleEsc);
    return () => window.removeEventListener("keydown", handleEsc);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard Shortcuts"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn select-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-[1rem] bg-[#15181D] shadow-2xl p-6 animate-slideDown space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3">
          <div className="flex items-center gap-2.5">
            <Keyboard className="w-5 h-5 text-primary" />
            <h3 className="font-heading text-base font-bold text-[#F3F4F6]">
              Keyboard shortcuts
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#9496A1] hover:text-[#F3F4F6] hover:bg-[#181820] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="space-y-4">
          <p className="text-xs text-[#A0A6B2]">
            Press{" "}
            <kbd className="px-1.5 py-0.5 rounded bg-[#1D2128] text-xs font-medium text-[#F2F4F7]">
              g
            </kbd>{" "}
            then a letter to jump anywhere.
          </p>

          <div className="grid grid-cols-2 gap-2">
            {Object.entries(KEYBOARD_SHORTCUTS).map(([key, item]) => (
              <div
                key={key}
                className="flex items-center justify-between text-xs rounded-lg bg-[#0E1013] px-3 py-2"
              >
                <span className="text-[#A0A6B2]">{item.label}</span>
                <span className="flex items-center gap-1 font-medium">
                  <kbd className="px-1.5 py-0.5 rounded bg-[#1D2128] text-[10px] text-[#F2F4F7]">
                    g
                  </kbd>
                  <kbd className="px-1.5 py-0.5 rounded bg-[#1D2128] text-[10px] text-[#22C55E] font-bold">
                    {key}
                  </kbd>
                </span>
              </div>
            ))}
          </div>

          <div className="pt-2 space-y-2">
            <div className="flex items-center justify-between text-xs rounded-lg bg-[#0E1013] px-3 py-2">
              <span className="text-[#A0A6B2]">Search films</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[#1D2128] text-[10px] font-medium text-[#F2F4F7]">
                /
              </kbd>
            </div>
            <div className="flex items-center justify-between text-xs rounded-lg bg-[#0E1013] px-3 py-2">
              <span className="text-[#A0A6B2]">Command palette</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[#1D2128] text-[10px] font-medium text-[#F2F4F7]">
                ⌘K
              </kbd>
            </div>
            <div className="flex items-center justify-between text-xs rounded-lg bg-[#0E1013] px-3 py-2">
              <span className="text-[#A0A6B2]">Show this help</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[#1D2128] text-[10px] font-medium text-[#F2F4F7]">
                ?
              </kbd>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
