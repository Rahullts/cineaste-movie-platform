"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import { TopNav } from "./top-nav";
import { FloatingDock } from "./floating-dock";
import { KeyboardShortcutsDialog } from "./keyboard-shortcuts-dialog";

export interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isDashboard = pathname === "/" || pathname === "/dashboard";
  const isMovieDetail = pathname.startsWith("/movie/") || pathname.startsWith("/tv/");
  const isFullBleed = isDashboard || isMovieDetail;
  const [isKeyboardShortcutsOpen, setIsKeyboardShortcutsOpen] =
    React.useState(false);

  React.useEffect(() => {
    const handleToggleShortcuts = () =>
      setIsKeyboardShortcutsOpen((prev) => !prev);
    window.addEventListener("toggle-keyboard-shortcuts", handleToggleShortcuts);
    return () => {
      window.removeEventListener("toggle-keyboard-shortcuts", handleToggleShortcuts);
    };
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground relative flex flex-col transition-colors duration-200 overflow-x-clip">
      {/* Top Header with Cineaste brand, global search veil, add title deck, theme, and profile studio */}
      <TopNav />

      {/* Dynamic Route Content - Full Viewport Width (no fixed dock occlusion on desktop) */}
      <main
        className={cn(
          "flex-1 w-full max-w-full min-w-0",
          isMovieDetail
            ? "pb-8 md:pb-4"
            : "pb-24 md:pb-10",
          isFullBleed
            ? "px-0 pt-0 -mt-16"
            : "px-4 sm:px-6 lg:px-8 pt-4 sm:pt-5"
        )}
      >
        {children}
      </main>

      {/* Footer — borderless open tonal close */}
      <footer className={cn(
        "w-full max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-10 py-6 text-xs text-muted-foreground",
        isMovieDetail ? "pb-6" : "pb-[calc(6rem+env(safe-area-inset-bottom,0px))] md:pb-6"
      )}>
        <div className="flex flex-wrap items-center justify-between gap-y-3">
          <div className="flex items-center gap-2">
            <span>&copy; {new Date().getFullYear()} Cineaste</span>
            <span className="opacity-40" aria-hidden="true">•</span>
            <span className="text-primary font-medium">Your Second Brain for Movies</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5">
            <Link
              href="/legal/privacy"
              className="hover:text-foreground transition-colors"
            >
              Privacy
            </Link>
            <Link
              href="/legal/terms"
              className="hover:text-foreground transition-colors"
            >
              Terms
            </Link>
            <Link
              href="/legal/cookies"
              className="hover:text-foreground transition-colors"
            >
              Cookies
            </Link>
            <Link
              href="/legal/data"
              className="hover:text-foreground transition-colors"
            >
              Data Policy
            </Link>
            <Link
              href="/legal/licensing"
              className="hover:text-foreground transition-colors"
            >
              Licensing
            </Link>
            <Link
              href="/legal/opensource"
              className="hover:text-foreground transition-colors"
            >
              Open Source
            </Link>
          </div>
        </div>
      </footer>

      {/* Floating Bottom-Center Horizontal Navigation Dock (Hidden on Movie Detail views to prevent text overlap) */}
      {!isMovieDetail && (
        <React.Suspense fallback={null}>
          <FloatingDock />
        </React.Suspense>
      )}

      {/* Keyboard Shortcuts Dialog ('?') */}
      <KeyboardShortcutsDialog
        isOpen={isKeyboardShortcutsOpen}
        onClose={() => setIsKeyboardShortcutsOpen(false)}
      />
    </div>
  );
}
