"use client";

import * as React from "react";
import Link from "next/link";
import { useUser } from "@/lib/user-context";
import { useLibrary } from "@/lib/library-store";
import { isWatchedStatus } from "@/lib/status-utils";
import { cn } from "@/lib/utils";
import {
  CinemaPassIcon,
  MonogramCrest,
  ProfileApertureIcon,
  ThresholdArrowIcon,
  VernierFadersIcon,
} from "@/components/ui/profile-crest";
import type { ProfileAura } from "./header-glass-shared";

export interface LiquidGlassProfileDockProps {
  isOpen: boolean;
  onClose: () => void;
  aura?: ProfileAura;
  onChangeAura?: (aura: ProfileAura) => void;
  onToast?: (msg: string) => void;
}

const TOTAL_TICKS = 14;

function getPlanMeta(
  plan: string | undefined,
  status: string | undefined,
  currentPeriodEnd: string | undefined
): { label: string; sub: string; litTicks: number; micro: string } {
  const safePlan = (plan || "free").toLowerCase();
  const safeStatus = (status || "active").toLowerCase();

  if (currentPeriodEnd) {
    const endMs = new Date(currentPeriodEnd).getTime();
    if (Number.isFinite(endMs)) {
      const diffDays = Math.ceil((endMs - Date.now()) / (1000 * 60 * 60 * 24));
      if (diffDays > 0 && diffDays <= 14 && safePlan === "free") {
        return {
          label: "Free Trial",
          sub: `· ${diffDays} Day${diffDays === 1 ? "" : "s"} Left`,
          litTicks: Math.max(1, Math.min(TOTAL_TICKS, diffDays)),
          micro: "Free Trial",
        };
      }
      if (diffDays > 0 && safePlan !== "free") {
        const title = safePlan === "premium" ? "Premium" : "Pro";
        return {
          label: `${title} Plan`,
          sub: safeStatus === "canceled" ? `· Ends in ${diffDays}d` : "· Active",
          litTicks: safeStatus === "canceled" ? Math.max(2, Math.min(TOTAL_TICKS, Math.round((diffDays / 30) * TOTAL_TICKS))) : TOTAL_TICKS,
          micro: title,
        };
      }
    }
  }

  if (safePlan === "premium") {
    return { label: "Premium Plan", sub: "· Active", litTicks: TOTAL_TICKS, micro: "Premium" };
  }
  if (safePlan === "pro") {
    return { label: "Pro Plan", sub: "· Active", litTicks: TOTAL_TICKS, micro: "Pro Plan" };
  }
  return { label: "Free Plan", sub: "· Active", litTicks: TOTAL_TICKS, micro: "Free Plan" };
}

/**
 * Compact Dark Cinematic Profile Console
 * Pure monochrome obsidian (#040507 -> #0A0B0F -> #F4F2EC), zero borders,
 * architectural monogram seal, real library telemetry + live 60fps waveform,
 * kinetic expanding 3-blade dock (Profile / Settings / Billing), and clean threshold auth.
 */
export function LiquidGlassProfileDock({
  isOpen,
  onClose,
  onToast,
}: LiquidGlassProfileDockProps) {
  const { user, isAuthenticated, signOut, openAuthModal } = useUser();
  const library = useLibrary();

  const consoleRef = React.useRef<HTMLDivElement | null>(null);
  const waveCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const waveBoostRef = React.useRef(0);
  const [avatarFailed, setAvatarFailed] = React.useState(false);

  const [animWatched, setAnimWatched] = React.useState(0);
  const [animHours, setAnimHours] = React.useState(0);
  const [animMins, setAnimMins] = React.useState(0);

  React.useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatar_url]);

  React.useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  // Genuine watched count & runtime hours/mins computed from real library
  const telemetry = React.useMemo(() => {
    const watchedList = (library.movies || []).filter((m) => isWatchedStatus(m.status));
    let totalMinutes = 0;
    for (const m of watchedList) {
      if (typeof m.runtime === "number" && Number.isFinite(m.runtime) && m.runtime > 0) {
        totalMinutes += Math.round(m.runtime);
      }
    }
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const sprocketOn =
      watchedList.length === 0
        ? 0
        : watchedList.length < 4
          ? 1
          : watchedList.length < 10
            ? 2
            : watchedList.length < 25
              ? 3
              : 4;
    return {
      watched: watchedList.length,
      hours,
      mins,
      sprocketOn,
    };
  }, [library.movies]);

  const planMeta = React.useMemo(
    () =>
      getPlanMeta(
        user.subscription?.plan,
        user.subscription?.status,
        user.subscription?.current_period_end
      ),
    [user.subscription?.plan, user.subscription?.status, user.subscription?.current_period_end]
  );

  // Smooth count-up when opening while authenticated
  React.useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    let raf = 0;
    const start = performance.now();
    const dur = 500;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      setAnimWatched(Math.round(telemetry.watched * ease));
      setAnimHours(Math.round(telemetry.hours * ease));
      setAnimMins(Math.round(telemetry.mins * ease));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isOpen, isAuthenticated, telemetry.watched, telemetry.hours, telemetry.mins]);

  // 60fps monochrome oscilloscope waveform inside Screen Time cell
  React.useEffect(() => {
    if (!isOpen || !isAuthenticated) return;
    const canvas = waveCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const W = 42;
    const H = 15;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let raf = 0;
    let phase = 0;
    const draw = () => {
      ctx.clearRect(0, 0, W, H);
      const amp = 3.2 + waveBoostRef.current * 1.9;
      phase += 0.045 + waveBoostRef.current * 0.03;

      ctx.beginPath();
      ctx.moveTo(0, H / 2);
      ctx.lineTo(W, H / 2);
      ctx.strokeStyle = "rgba(244, 242, 236, 0.1)";
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const norm = x / W;
        const envelope = Math.sin(norm * Math.PI);
        const y = H / 2 + Math.sin(norm * Math.PI * 3.2 + phase) * amp * envelope;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = "rgba(244, 242, 236, 0.78)";
      ctx.lineWidth = 1.25;
      ctx.stroke();

      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [isOpen, isAuthenticated]);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = consoleRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width;
    const py = (e.clientY - r.top) / r.height;
    el.style.setProperty("--pc-mx", `${(px * 100).toFixed(1)}%`);
    el.style.setProperty("--pc-my", `${(py * 100).toFixed(1)}%`);
    el.style.setProperty("--pc-tilt", `${((px - 0.5) * 10).toFixed(1)}deg`);
  };

  const handleMouseLeave = () => {
    const el = consoleRef.current;
    if (!el) return;
    el.style.setProperty("--pc-tilt", "0deg");
  };

  const handleSignOut = async () => {
    onClose();
    await signOut();
    onToast?.("Signed out");
  };

  const handleLogin = () => {
    onClose();
    openAuthModal("signin");
  };

  const displayName = user.display_name || "CIMA Member";
  const displayEmail = user.email || "";
  const showAvatarImg = Boolean(isAuthenticated && user.avatar_url && !avatarFailed);

  const blades = [
    {
      id: "profile",
      href: "/profile",
      num: "01",
      title: "My Profile",
      micro: "Identity",
      icon: <ProfileApertureIcon className="text-[#C9CBD2] group-hover/blade:text-[#F4F2EC]" />,
    },
    {
      id: "settings",
      href: "/settings",
      num: "02",
      title: "Settings",
      micro: "Controls",
      icon: <VernierFadersIcon className="text-[#C9CBD2] group-hover/blade:text-[#F4F2EC]" />,
    },
    {
      id: "billing",
      href: "/billing",
      num: "03",
      title: "Billing",
      micro: planMeta.micro,
      icon: <CinemaPassIcon className="text-[#C9CBD2] group-hover/blade:text-[#F4F2EC]" />,
    },
  ];

  return (
    <>
      <style>{`
        @keyframes cineasteProfileRimGlint {
          0% { transform: translateX(-110%); opacity: 0; }
          35% { opacity: 0.85; }
          100% { transform: translateX(220%); opacity: 0; }
        }
        .cineaste-profile-console {
          background: linear-gradient(166deg, rgba(16, 18, 24, 0.96) 0%, rgba(8, 9, 13, 0.985) 100%);
          backdrop-filter: blur(36px) saturate(110%);
          -webkit-backdrop-filter: blur(36px) saturate(110%);
          box-shadow:
            0 44px 110px -20px rgba(0, 0, 0, 0.96),
            0 14px 36px -12px rgba(0, 0, 0, 0.85),
            inset 0 1px 0 rgba(255, 255, 255, 0.11),
            inset 0 -1px 0 rgba(255, 255, 255, 0.03);
          transform-origin: top right;
          transform: translateY(-10px) scale(0.93);
          clip-path: inset(0 0 100% 0 round 20px);
          opacity: 0;
          pointer-events: none;
          transition:
            transform 0.46s cubic-bezier(0.16, 1, 0.3, 1),
            clip-path 0.48s cubic-bezier(0.16, 1, 0.3, 1),
            opacity 0.24s ease;
        }
        .cineaste-profile-layer.open .cineaste-profile-console {
          transform: translateY(0) scale(1);
          clip-path: inset(0 0 0% 0 round 20px);
          opacity: 1;
          pointer-events: auto;
        }
        .cineaste-profile-sheen {
          background: radial-gradient(
            210px circle at var(--pc-mx, 50%) var(--pc-my, 15%),
            rgba(244, 242, 236, 0.065),
            transparent 72%
          );
        }
        .cineaste-profile-layer.open .cineaste-profile-glint {
          animation: cineasteProfileRimGlint 1.15s cubic-bezier(0.22, 1, 0.36, 1) 0.12s both;
        }
        .cineaste-profile-layer.open .cineaste-pc-stagger {
          opacity: 1;
          transform: translateY(0);
        }
        .cineaste-pc-stagger {
          opacity: 0;
          transform: translateY(10px);
          transition:
            opacity 0.42s cubic-bezier(0.22, 1, 0.36, 1) var(--st, 0ms),
            transform 0.48s cubic-bezier(0.22, 1, 0.36, 1) var(--st, 0ms);
        }
        .cineaste-profile-layer.open .cineaste-trial-tick.lit {
          background: #F4F2EC;
          transform: scaleY(1);
          box-shadow: 0 0 5px rgba(244, 242, 236, 0.4);
        }
        .cineaste-profile-layer.open .cineaste-trial-tick.dim {
          transform: scaleY(0.55);
        }
        .cineaste-blades-row:hover .cineaste-kinetic-blade {
          opacity: 0.68;
        }
        .cineaste-blades-row .cineaste-kinetic-blade:hover,
        .cineaste-blades-row .cineaste-kinetic-blade:focus-visible {
          flex: 1.56 1 0%;
          opacity: 1;
          background: linear-gradient(155deg, rgba(244, 242, 236, 0.11) 0%, rgba(244, 242, 236, 0.035) 100%);
          transform: translateY(-1.5px);
          box-shadow:
            0 14px 28px -12px rgba(0, 0, 0, 0.9),
            inset 0 1px 0 rgba(255, 255, 255, 0.18);
        }
      `}</style>

      <div
        className={cn(
          "cineaste-profile-layer fixed inset-0 z-50",
          isOpen ? "open pointer-events-auto" : "pointer-events-none"
        )}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        aria-hidden={!isOpen}
      >
        <div
          ref={consoleRef}
          role="menu"
          aria-label="Account menu"
          onMouseMove={handleMouseMove}
          onMouseLeave={handleMouseLeave}
          className="cineaste-profile-console group/console fixed top-[66px] right-3 sm:right-6 lg:right-9 w-[min(296px,calc(100vw-24px))] rounded-[20px] overflow-hidden text-[#F4F2EC]"
        >
          {/* Rim Glint + Ambient Studio Overhead Light + Cursor Sheen */}
          <div
            aria-hidden="true"
            className="cineaste-profile-glint pointer-events-none absolute top-0 left-0 w-1/2 h-[1px] z-10 opacity-0"
            style={{
              background:
                "linear-gradient(90deg, transparent, rgba(244, 242, 236, 0.58), transparent)",
            }}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-[42px] left-1/2 -translate-x-1/2 w-[240px] h-[110px] rounded-full z-0"
            style={{
              background: "radial-gradient(circle, rgba(244, 242, 236, 0.065) 0%, transparent 72%)",
            }}
          />
          <div
            aria-hidden="true"
            className="cineaste-profile-sheen pointer-events-none absolute inset-0 z-[1] opacity-0 group-hover/console:opacity-100 transition-opacity duration-300"
          />

          {!isAuthenticated ? (
            <div className="relative z-[2] p-[18px_16px_14px] flex flex-col gap-3.5">
              <div className="cineaste-pc-stagger" style={{ "--st": "35ms" } as React.CSSProperties}>
                <div className="font-mono text-[9px] tracking-[0.18em] uppercase text-[#7E828E]">
                  GUEST ACCESS
                </div>
                <div
                  className="text-[17px] font-semibold mt-1 text-[#F4F2EC]"
                  style={{ fontFamily: "'Outfit', 'Inter', sans-serif", letterSpacing: "-0.025em" }}
                >
                  Enter your cinema vault
                </div>
                <p className="text-[11.5px] text-[#7E828E] mt-1 leading-relaxed">
                  Sign in to access your profile, settings, and active cinema plan.
                </p>
              </div>

              <button
                type="button"
                data-testid="profile-dock-login-btn"
                onClick={handleLogin}
                className="cineaste-pc-stagger w-full h-[38px] rounded-[11px] px-3.5 bg-[#F4F2EC] hover:bg-white text-[#040507] text-[12.5px] font-bold flex items-center justify-between transition-all duration-200 hover:-translate-y-px hover:shadow-[0_14px_30px_-10px_rgba(244,242,236,0.32)] cursor-pointer border-0"
                style={{
                  fontFamily: "'Outfit', 'Inter', sans-serif",
                  letterSpacing: "-0.01em",
                  "--st": "85ms",
                } as React.CSSProperties}
              >
                <span>Log In</span>
                <ThresholdArrowIcon />
              </button>

              <div
                className="cineaste-pc-stagger grid grid-cols-2 gap-1.5"
                style={{ "--st": "120ms" } as React.CSSProperties}
              >
                <Link
                  href="/discover"
                  role="menuitem"
                  onClick={onClose}
                  className="h-[34px] rounded-[10px] bg-white/[0.035] hover:bg-white/[0.08] text-[11.5px] font-medium text-[#C9CBD2] hover:text-[#F4F2EC] flex items-center justify-center transition-colors"
                >
                  Discover
                </Link>
                <Link
                  href="/settings"
                  role="menuitem"
                  onClick={onClose}
                  className="h-[34px] rounded-[10px] bg-white/[0.035] hover:bg-white/[0.08] text-[11.5px] font-medium text-[#C9CBD2] hover:text-[#F4F2EC] flex items-center justify-center transition-colors"
                >
                  Settings
                </Link>
              </div>
            </div>
          ) : (
            <>
              {/* ZONE A — Identity + 14-Tick Plan Light-Gauge */}
              <div
                className="cineaste-pc-stagger relative z-[2] p-[15px_15px_12px]"
                style={{ "--st": "30ms" } as React.CSSProperties}
              >
                <div className="flex items-center gap-[11px]">
                  <div
                    className="relative w-[38px] h-[38px] rounded-[11px] shrink-0 flex items-center justify-center overflow-hidden text-[#F4F2EC]"
                    style={{
                      background: "linear-gradient(155deg, #1E222D 0%, #0C0E13 100%)",
                      boxShadow:
                        "inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 8px 18px rgba(0, 0, 0, 0.78)",
                    }}
                  >
                    {showAvatarImg ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={user.avatar_url}
                        alt={displayName}
                        onError={() => setAvatarFailed(true)}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className="relative z-[2] transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{ transform: "rotate(var(--pc-tilt, 0deg))" }}
                      >
                        <MonogramCrest initial={displayName || displayEmail || "C"} size={18} />
                      </div>
                    )}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 opacity-75"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(255, 255, 255, 0.12) 0%, transparent 52%)",
                      }}
                    />
                  </div>

                  <div className="min-w-0 flex-1">
                    <div
                      className="text-[14.5px] font-semibold text-[#F4F2EC] leading-tight truncate"
                      style={{
                        fontFamily: "'Outfit', 'Inter', sans-serif",
                        letterSpacing: "-0.025em",
                      }}
                    >
                      {displayName}
                    </div>
                    {displayEmail && (
                      <div className="text-[11px] text-[#7E828E] mt-0.5 truncate">
                        {displayEmail}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className="mt-3 flex items-center justify-between gap-2.5 px-2.5 py-[7px] rounded-[10px] bg-white/[0.03]"
                  style={{ boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.045)" }}
                >
                  <div className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <span
                      className="text-[10.5px] font-semibold tracking-[0.03em] text-[#F4F2EC]"
                      style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                    >
                      {planMeta.label}
                    </span>
                    <span className="font-mono text-[9.5px] text-[#DDD6C7]/80">
                      {planMeta.sub}
                    </span>
                  </div>

                  <div className="flex items-center gap-[2.5px] h-[9px]" aria-hidden="true">
                    {Array.from({ length: TOTAL_TICKS }, (_, idx) => {
                      const lit = idx < planMeta.litTicks;
                      return (
                        <span
                          key={idx}
                          className={cn(
                            "cineaste-trial-tick w-[1.8px] h-[8px] rounded-full bg-[#F4F2EC]/[0.14] scale-y-[0.35] transition-all duration-[360ms] ease-[cubic-bezier(0.22,1,0.36,1)]",
                            lit ? "lit" : "dim"
                          )}
                          style={{ transitionDelay: `${100 + idx * 20}ms` }}
                        />
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* ZONE B — Recessed Telemetry Strip (Real Watched + Real Screen Time + Waveform) */}
              <div
                onMouseEnter={() => {
                  waveBoostRef.current = 1;
                }}
                onMouseLeave={() => {
                  waveBoostRef.current = 0;
                }}
                className="cineaste-pc-stagger relative z-[2] mx-[11px] rounded-[13px] grid grid-cols-[0.85fr_1.15fr] overflow-hidden"
                style={{
                  "--st": "75ms",
                  background:
                    "linear-gradient(180deg, rgba(5, 6, 9, 0.78) 0%, rgba(11, 13, 18, 0.86) 100%)",
                  boxShadow:
                    "inset 0 1px 0 rgba(255, 255, 255, 0.035), inset 0 2px 8px rgba(0, 0, 0, 0.55)",
                } as React.CSSProperties}
              >
                <div className="relative px-3 py-2.5 flex flex-col justify-between gap-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-[8.5px] tracking-[0.13em] uppercase text-[#7E828E]">
                      Watched
                    </span>
                    <div className="flex items-center gap-[2.5px]" aria-hidden="true">
                      {[0, 1, 2, 3].map((idx) => (
                        <span
                          key={idx}
                          className={cn(
                            "w-[4px] h-[2.5px] rounded-[1px]",
                            idx < telemetry.sprocketOn
                              ? "bg-[#DDD6C7]"
                              : "bg-[#F4F2EC]/[0.16]"
                          )}
                        />
                      ))}
                    </div>
                  </div>
                  <div
                    className="text-[19px] font-bold text-[#F4F2EC] leading-none tabular-nums"
                    style={{
                      fontFamily: "'Outfit', 'Inter', sans-serif",
                      letterSpacing: "-0.025em",
                    }}
                  >
                    {String(animWatched).padStart(2, "0")}
                  </div>
                </div>

                <div className="relative px-3 py-2.5 flex flex-col justify-between gap-1">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 top-3 bottom-3 w-[1px]"
                    style={{
                      background:
                        "linear-gradient(180deg, transparent, rgba(244, 242, 236, 0.09), transparent)",
                    }}
                  />
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-mono text-[8.5px] tracking-[0.13em] uppercase text-[#7E828E]">
                      Screen Time
                    </span>
                    <canvas
                      ref={waveCanvasRef}
                      aria-hidden="true"
                      className="w-[42px] h-[15px] block opacity-85"
                    />
                  </div>
                  <div
                    className="text-[19px] font-bold text-[#F4F2EC] leading-none tabular-nums"
                    style={{
                      fontFamily: "'Outfit', 'Inter', sans-serif",
                      letterSpacing: "-0.025em",
                    }}
                  >
                    <span>{animHours}</span>
                    <span className="text-[11px] font-medium text-[#7E828E] ml-px">h</span>
                    <span className="ml-0.5">{String(animMins).padStart(2, "0")}</span>
                    <span className="text-[11px] font-medium text-[#7E828E] ml-px">m</span>
                  </div>
                </div>
              </div>

              {/* ZONE C — Kinetic Expanding 3-Blade Dock */}
              <div
                className="cineaste-pc-stagger relative z-[2] px-[11px] pt-2.5 pb-2"
                style={{ "--st": "120ms" } as React.CSSProperties}
              >
                <div className="cineaste-blades-row flex gap-1.5 h-[78px]">
                  {blades.map((b) => (
                    <Link
                      key={b.id}
                      href={b.href}
                      role="menuitem"
                      onClick={onClose}
                      className="cineaste-kinetic-blade group/blade relative flex-1 min-w-0 rounded-[13px] p-2.5 bg-white/[0.032] flex flex-col justify-between items-start text-left overflow-hidden transition-[flex,background-color,transform,box-shadow,opacity] duration-[420ms] ease-[cubic-bezier(0.22,1,0.36,1)] active:scale-[0.97] border-0"
                      style={{ boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.06)" }}
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-0 inset-x-[16%] h-[1.5px] opacity-0 scale-x-[0.3] group-hover/blade:opacity-85 group-hover/blade:scale-x-100 transition-all duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                        style={{
                          background: "linear-gradient(90deg, transparent, #F4F2EC, transparent)",
                        }}
                      />
                      <div className="w-full flex items-start justify-between">
                        {b.icon}
                        <span className="font-mono text-[8.5px] text-[#4D515C] group-hover/blade:text-[#DDD6C7] transition-colors">
                          {b.num}
                        </span>
                      </div>
                      <div className="w-full min-w-0">
                        <div
                          className="text-[11.5px] font-semibold text-[#F4F2EC] whitespace-nowrap leading-tight"
                          style={{ fontFamily: "'Outfit', 'Inter', sans-serif" }}
                        >
                          {b.title}
                        </div>
                        <div className="mt-0.5 text-[9px] text-[#7E828E] group-hover/blade:text-[#DDD6C7] whitespace-nowrap overflow-hidden text-ellipsis opacity-55 group-hover/blade:opacity-100 translate-y-[1.5px] group-hover/blade:translate-y-0 transition-all duration-300">
                          {b.micro}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>

              {/* ZONE D — Quick Discover & Sign Out Threshold */}
              <div
                className="cineaste-pc-stagger relative z-[2] px-[11px] pt-0.5 pb-[11px] flex flex-col gap-1.5"
                style={{ "--st": "165ms" } as React.CSSProperties}
              >
                <Link
                  href="/discover"
                  role="menuitem"
                  onClick={onClose}
                  className="group/disc w-full h-[34px] rounded-[11px] px-[13px] bg-white/[0.025] hover:bg-[#F4F2EC]/[0.07] text-[11.5px] font-medium text-[#C9CBD2] hover:text-[#F4F2EC] flex items-center justify-between transition-all duration-200"
                >
                  <span>Explore Discover</span>
                  <ThresholdArrowIcon className="group-hover/disc:translate-x-[3px]" />
                </Link>
                <button
                  type="button"
                  role="menuitem"
                  data-testid="profile-dock-signout-btn"
                  onClick={handleSignOut}
                  className="group/out w-full h-[36px] rounded-[11px] px-[13px] bg-white/[0.025] hover:bg-[#F4F2EC]/[0.085] text-[11.5px] font-medium text-[#7E828E] hover:text-[#F4F2EC] flex items-center justify-between transition-all duration-200 cursor-pointer border-0"
                  style={{ boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.045)" }}
                >
                  <span>Sign Out</span>
                  <ThresholdArrowIcon className="group-hover/out:translate-x-[3px]" />
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
