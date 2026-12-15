"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@/lib/user-context";
import { AuthModal } from "@/components/auth/auth-modal";
import type { LandingCatalogBundle, LandingMovieItem } from "@/lib/landing-catalog";
import { LandingHeader } from "./landing-header";
import { CinemaHero } from "./cinema-hero";
import { WorldOfCinemaMasonry } from "./world-of-cinema-masonry";
import { WatchlistPersonalPreview } from "./watchlist-personal-preview";
import { DiscoveryShowcase } from "./discovery-showcase";
import { EditorialStorySections } from "./editorial-story-sections";
import "./landing-scroll.css";

interface LandingPageProps {
  initialCatalog: LandingCatalogBundle;
}

export function LandingPage({ initialCatalog }: LandingPageProps) {
  const router = useRouter();
  const { isAuthenticated, isLoaded } = useUser();
  const [authModalOpen, setAuthModalOpen] = React.useState(false);
  const [authMode, setAuthMode] = React.useState<"signin" | "signup">("signup");
  const progressFillRef = React.useRef<HTMLDivElement | null>(null);

  React.useEffect(() => {
    if (isLoaded && isAuthenticated) {
      router.replace("/dashboard");
    }
  }, [isLoaded, isAuthenticated, router]);

  // Fallback top scroll progress hairline when browser lacks CSS animation-timeline: scroll()
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const nativeSupported =
      typeof CSS !== "undefined" &&
      typeof CSS.supports === "function" &&
      CSS.supports("animation-timeline", "scroll()");
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (nativeSupported || prefersReduced) return;

    let raf = 0;
    const update = () => {
      raf = 0;
      if (!progressFillRef.current) return;
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const ratio = Math.max(0, Math.min(1, window.scrollY / scrollable));
      progressFillRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };
    const onScroll = () => {
      if (!raf) raf = window.requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  // Progressive scroll-triggered reveal across below-the-fold sections (respecting reduced-motion)
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const targets = Array.from(document.querySelectorAll<HTMLElement>("section:not(:first-of-type)"));
    targets.forEach((el) => el.classList.add("landing-reveal"));

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            io.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.08, rootMargin: "0px 0px -40px 0px" }
    );
    targets.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  const launchAuth = React.useCallback((mode: "signin" | "signup") => {
    setAuthMode(mode);
    setAuthModalOpen(true);
  }, []);

  const handleQuickSave = React.useCallback(
    (_movie: LandingMovieItem) => {
      launchAuth("signup");
    },
    [launchAuth]
  );

  const handlePointerMove = React.useCallback((e: React.PointerEvent<HTMLDivElement>) => {
    const host = (e.target as HTMLElement | null)?.closest?.(".landing-spotlight-host") as HTMLElement | null;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    host.style.setProperty("--mouse-x", `${e.clientX - rect.left}px`);
    host.style.setProperty("--mouse-y", `${e.clientY - rect.top}px`);
  }, []);

  return (
    <div
      onPointerMove={handlePointerMove}
      className="cineaste-landing min-h-screen relative selection:bg-[#E2A83C] selection:text-[#08090F]"
    >
      <div className="landing-progress-track" aria-hidden="true">
        <div ref={progressFillRef} className="landing-progress-fill" />
      </div>

      <LandingHeader onAuth={launchAuth} />

      <main>
        <CinemaHero
          backdropFilm={initialCatalog.heroBackdrop}
          posters={initialCatalog.heroPosters}
          onAuth={launchAuth}
        />

        <WorldOfCinemaMasonry
          films={initialCatalog.masonryFilms}
          onQuickSave={handleQuickSave}
        />

        <WatchlistPersonalPreview
          watchlistFilms={initialCatalog.watchlistPreview}
          personalFilms={initialCatalog.collectionFilms}
          onAuth={launchAuth}
        />

        <DiscoveryShowcase
          trending={initialCatalog.trending}
          criticallyAcclaimed={initialCatalog.criticallyAcclaimed}
          hiddenGems={initialCatalog.hiddenGems}
          comingSoon={initialCatalog.comingSoon}
          indianCinema={initialCatalog.indianCinema}
        />

        <EditorialStorySections
          diaryLead={initialCatalog.diaryLead}
          collectionFilms={initialCatalog.collectionFilms}
          closingBackdrop={initialCatalog.collectionFilms[2] || initialCatalog.heroBackdrop}
          onAuth={launchAuth}
        />
      </main>

      <AuthModal
        isOpen={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        defaultMode={authMode}
        onSuccess={() => {
          setAuthModalOpen(false);
          router.push("/dashboard");
        }}
      />
    </div>
  );
}
