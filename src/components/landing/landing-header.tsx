"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Menu, X } from "lucide-react";
import { CineasteLogo } from "@/components/ui/cineaste-logo";

interface LandingHeaderProps {
  onAuth: (mode: "signin" | "signup") => void;
}

const NAV_LINKS = [
  { href: "/discover", label: "Discover" },
  { href: "#watchlist", label: "Features" },
  { href: "#experience", label: "Experience" },
  { href: "#about", label: "About" },
] as const;

const PAPER_SECTION_IDS = new Set([
  "world-of-cinema",
  "watchlist",
  "diary",
  "collections",
  "about",
]);

export function LandingHeader({ onAuth }: LandingHeaderProps) {
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [isPaperHeader, setIsPaperHeader] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);

  React.useEffect(() => {
    const checkHeaderTheme = () => {
      setIsScrolled(window.scrollY > 36);
      const probeY = 72;
      const sections = Array.from(document.querySelectorAll<HTMLElement>("section"));
      let overPaper = false;
      for (const sec of sections) {
        const rect = sec.getBoundingClientRect();
        if (rect.top <= probeY && rect.bottom >= probeY) {
          overPaper = PAPER_SECTION_IDS.has(sec.id);
          break;
        }
      }
      setIsPaperHeader(overPaper);
    };

    checkHeaderTheme();
    window.addEventListener("scroll", checkHeaderTheme, { passive: true });
    window.addEventListener("resize", checkHeaderTheme, { passive: true });
    return () => {
      window.removeEventListener("scroll", checkHeaderTheme);
      window.removeEventListener("resize", checkHeaderTheme);
    };
  }, []);

  const openDrawer = () => {
    const dlg = dialogRef.current;
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    setDrawerOpen(true);
  };

  const closeDrawer = () => {
    const dlg = dialogRef.current;
    if (dlg && dlg.open) dlg.close();
    setDrawerOpen(false);
  };

  return (
    <>
      <header
        className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
          isPaperHeader
            ? "bg-[#F4F0E8]/95 backdrop-blur-xl border-b border-[#111115]/15 text-[#111115]"
            : isScrolled
              ? "bg-[#0B0C10]/90 backdrop-blur-xl border-b border-white/[0.08] text-[#FAF8F5]"
              : "bg-gradient-to-b from-[#0B0C10]/85 via-[#0B0C10]/40 to-transparent border-b border-transparent text-[#FAF8F5]"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0 group" aria-label="Cineaste home">
            <CineasteLogo
              size={24}
              showWordmark={true}
              forceLightWordmark={!isPaperHeader}
              themeMode={isPaperHeader ? "light" : "dark"}
            />
          </Link>

          <nav aria-label="Primary" className="hidden lg:flex items-center gap-8">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className={`text-xs font-medium tracking-[0.06em] uppercase pb-0.5 border-b border-transparent transition-colors whitespace-nowrap ${
                  isPaperHeader
                    ? "text-[#111115]/80 hover:text-[#C43118] hover:border-[#C43118]"
                    : "text-[#FAF8F5]/85 hover:text-[#E2A83C] hover:border-[#E2A83C]"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onAuth("signin")}
              className={`hidden sm:inline-flex items-center justify-center min-h-[38px] px-3.5 rounded-md text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                isPaperHeader
                  ? "text-[#111115] hover:bg-[#111115]/[0.07]"
                  : "text-[#FAF8F5]/90 hover:text-[#FAF8F5] hover:bg-white/[0.08]"
              }`}
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => onAuth("signup")}
              className={`inline-flex items-center justify-center min-h-[38px] px-4 rounded-md text-xs font-semibold tracking-wide transition cursor-pointer whitespace-nowrap ${
                isPaperHeader
                  ? "bg-[#C43118] hover:bg-[#A62612] text-[#FAF8F5] shadow-[0_8px_20px_-6px_rgba(196,49,24,0.45)]"
                  : "bg-[#FAF8F5] hover:bg-white text-[#111115] shadow-[0_8px_20px_-6px_rgba(255,255,255,0.28)]"
              }`}
            >
              Create Account
            </button>

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="landing-mobile-drawer"
              className={`lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-md transition cursor-pointer ${
                isPaperHeader ? "text-[#111115] hover:bg-[#111115]/[0.08]" : "text-[#FAF8F5] hover:bg-white/[0.08]"
              }`}
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Native <dialog> Navigation Drawer in Crisp Warm Monograph Paper */}
      <dialog
        id="landing-mobile-drawer"
        ref={dialogRef}
        aria-label="Navigation menu"
        onCancel={(e) => {
          e.preventDefault();
          closeDrawer();
        }}
        onClick={(e) => {
          if (e.target === dialogRef.current) closeDrawer();
        }}
        className="landing-mobile-drawer"
      >
        <div className="min-h-[100dvh] w-[min(86vw,22rem)] ml-auto bg-[#F4F0E8] border-l border-[#111115]/15 p-6 flex flex-col justify-between shadow-2xl text-[#111115]">
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <CineasteLogo size={22} showWordmark={true} themeMode="light" />
              <button
                type="button"
                onClick={closeDrawer}
                autoFocus
                aria-label="Close navigation menu"
                className="w-10 h-10 rounded-md bg-[#111115]/[0.06] hover:bg-[#111115]/[0.12] text-[#111115] grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex flex-col divide-y divide-[#111115]/10">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={closeDrawer}
                  className="min-h-[50px] px-1 flex items-center justify-between text-base font-medium text-[#111115] hover:text-[#C43118] transition"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 text-[#4A4945]" aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </div>

          <div className="space-y-3 pt-6 border-t border-[#111115]/15">
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onAuth("signin");
              }}
              className="w-full min-h-[46px] rounded-md border border-[#111115]/25 hover:bg-[#111115]/[0.05] text-[#111115] text-sm font-medium transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onAuth("signup");
              }}
              className="w-full min-h-[46px] rounded-md bg-[#C43118] hover:bg-[#A62612] text-[#FAF8F5] text-sm font-semibold transition cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
