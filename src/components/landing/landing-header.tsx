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

export function LandingHeader({ onAuth }: LandingHeaderProps) {
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const dialogRef = React.useRef<HTMLDialogElement | null>(null);

  React.useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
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
          isScrolled
            ? "bg-[#0A0B0F]/88 backdrop-blur-xl border-b border-white/[0.06]"
            : "bg-gradient-to-b from-[#0A0B0F]/85 via-[#0A0B0F]/40 to-transparent border-b border-transparent"
        }`}
      >
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-12 h-16 flex items-center justify-between gap-4">
          {/* Left: Cineaste Brand */}
          <Link href="/" className="shrink-0 group" aria-label="Cineaste home">
            <CineasteLogo size={24} showWordmark={true} forceLightWordmark={true} />
          </Link>

          {/* Center: Lightweight Inline Desktop Navigation */}
          <nav aria-label="Primary" className="hidden lg:flex items-center gap-8">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="text-xs font-medium tracking-wide text-[#F3F4F6]/80 hover:text-[#00D664] transition-colors whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {/* Right: Desktop Auth Actions + Mobile/Tablet Drawer Trigger */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onAuth("signin")}
              className="hidden sm:inline-flex items-center justify-center min-h-[38px] px-3.5 rounded-full text-xs font-medium text-[#F3F4F6]/85 hover:text-[#F3F4F6] hover:bg-white/[0.06] transition cursor-pointer whitespace-nowrap"
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => onAuth("signup")}
              className="inline-flex items-center justify-center min-h-[38px] px-4 rounded-full bg-[#00D664] hover:bg-[#00BE58] text-[#050806] text-xs font-semibold transition cursor-pointer whitespace-nowrap shadow-[0_6px_20px_-6px_rgba(0,214,100,0.45)]"
            >
              Create Account
            </button>

            <button
              type="button"
              onClick={openDrawer}
              aria-label="Open menu"
              aria-expanded={drawerOpen}
              aria-controls="landing-mobile-drawer"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-full text-[#F3F4F6] hover:bg-white/[0.08] transition cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Native <dialog> Navigation Drawer for Mobile Viewports */}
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
        <div className="min-h-[100dvh] w-[min(86vw,22rem)] ml-auto bg-[#101118] border-l border-white/[0.08] p-6 flex flex-col justify-between shadow-2xl">
          <div className="space-y-8">
            <div className="flex items-center justify-between">
              <CineasteLogo size={22} showWordmark={true} forceLightWordmark={true} />
              <button
                type="button"
                onClick={closeDrawer}
                autoFocus
                aria-label="Close navigation menu"
                className="w-10 h-10 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#F3F4F6] grid place-items-center cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.label}
                  href={item.href}
                  onClick={closeDrawer}
                  className="min-h-[46px] px-3 rounded-xl flex items-center justify-between text-base font-medium text-[#F3F4F6] hover:bg-white/[0.06] transition"
                >
                  <span>{item.label}</span>
                  <ArrowRight className="w-4 h-4 text-[#9CA3AF]" aria-hidden="true" />
                </Link>
              ))}
            </nav>
          </div>

          <div className="space-y-3 pt-6 border-t border-white/[0.08]">
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onAuth("signin");
              }}
              className="w-full min-h-[46px] rounded-full bg-white/[0.06] hover:bg-white/[0.1] text-[#F3F4F6] text-sm font-medium transition cursor-pointer"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                closeDrawer();
                onAuth("signup");
              }}
              className="w-full min-h-[46px] rounded-full bg-[#00D664] hover:bg-[#00BE58] text-[#050806] text-sm font-semibold transition cursor-pointer"
            >
              Create Account
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
