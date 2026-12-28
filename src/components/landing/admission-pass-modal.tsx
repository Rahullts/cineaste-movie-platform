"use client";

import * as React from "react";
import { getBrowserClient, getSupabaseConfig } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

export interface AdmissionPassModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: "signin" | "signup";
  onSuccess?: () => void;
  onToast?: (msg: string) => void;
}

/**
 * Cineaste Admission Pass Modal (Landing Page Only)
 * Compact single-column glass cinema ticket with semicircular cutouts,
 * dashed perforation seam, cursor-tracking projector glow, and real Supabase Auth
 * (email/password sign-in, sign-up with Full Name, password reset, Google & GitHub OAuth).
 */
export function AdmissionPassModal({
  isOpen,
  onClose,
  defaultMode = "signin",
  onSuccess,
  onToast,
}: AdmissionPassModalProps) {
  const ticketRef = React.useRef<HTMLDivElement | null>(null);
  const emailInputRef = React.useRef<HTMLInputElement | null>(null);
  const nameInputRef = React.useRef<HTMLInputElement | null>(null);
  const passwordInputRef = React.useRef<HTMLInputElement | null>(null);
  const oauthInFlightRef = React.useRef(false);

  const [mode, setMode] = React.useState<"signin" | "signup">(defaultMode);
  const [closing, setClosing] = React.useState(false);
  const [fullName, setFullName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [showPassword, setShowPassword] = React.useState(false);
  const [submitting, setSubmitting] = React.useState(false);
  const [submittingLabel, setSubmittingLabel] = React.useState("Admitting...");
  const [message, setMessage] = React.useState<{
    text: string;
    tone: "error" | "success";
  } | null>(null);
  const [admittedState, setAdmittedState] = React.useState<{
    title: string;
    sub: string;
    canResetView: boolean;
  } | null>(null);

  const isCreateMode = mode === "signup";
  const isConfigured = React.useMemo(() => getSupabaseConfig().isConfigured, [isOpen]);

  React.useEffect(() => {
    if (!isOpen) return;
    oauthInFlightRef.current = false;
    setClosing(false);
    setMode(defaultMode);
    setShowPassword(false);
    setSubmitting(false);
    setMessage(null);
    setAdmittedState(null);
  }, [isOpen, defaultMode]);

  const requestClose = React.useCallback(() => {
    setClosing(true);
    window.setTimeout(() => {
      setClosing(false);
      onClose();
    }, 240);
  }, [onClose]);

  React.useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        requestClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey, true);
    };
  }, [isOpen, requestClose]);

  if (!isOpen) return null;

  const validateEmail = (value: string) => {
    const trimmed = value.trim();
    if (!trimmed) return "Email is required";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      return "Enter a valid email address";
    }
    return null;
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ticketRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    el.style.setProperty("--ap-mx", `${e.clientX - rect.left}px`);
    el.style.setProperty("--ap-my", `${e.clientY - rect.top}px`);
    el.style.setProperty("--ap-glow", "1");
  };

  const handlePointerLeave = () => {
    ticketRef.current?.style.setProperty("--ap-glow", "0");
  };

  const handleToggleMode = () => {
    if (submitting) return;
    setMessage(null);
    setAdmittedState(null);
    setMode((prev) => (prev === "signin" ? "signup" : "signin"));
  };

  const handleForgot = async () => {
    if (submitting) return;
    const err = validateEmail(email);
    if (err) {
      setMessage({ text: "Enter your email address first", tone: "error" });
      emailInputRef.current?.focus();
      return;
    }

    const supabase = getBrowserClient();
    if (!supabase || !isConfigured) {
      setMessage({
        text: "Cloud auth is unavailable in this environment",
        tone: "error",
      });
      return;
    }

    setSubmitting(true);
    setSubmittingLabel("Sending link...");
    setMessage(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) {
        setMessage({ text: error.message, tone: "error" });
      } else {
        setMessage({
          text: `Reset link sent to ${email.trim()}`,
          tone: "success",
        });
      }
    } catch (e: any) {
      setMessage({
        text: e?.message || "Failed to send reset link",
        tone: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setMessage(null);

    if (isCreateMode && !fullName.trim()) {
      setMessage({ text: "Please enter your name", tone: "error" });
      nameInputRef.current?.focus();
      return;
    }

    const emailErr = validateEmail(email);
    if (emailErr) {
      setMessage({ text: emailErr, tone: "error" });
      emailInputRef.current?.focus();
      return;
    }

    if (!password) {
      setMessage({ text: "Password is required", tone: "error" });
      passwordInputRef.current?.focus();
      return;
    }

    if (password.length < 6) {
      setMessage({ text: "Password must be at least 6 characters", tone: "error" });
      passwordInputRef.current?.focus();
      return;
    }

    const supabase = getBrowserClient();
    if (!supabase || !isConfigured) {
      setMessage({
        text: "Cloud auth is not configured in this environment",
        tone: "error",
      });
      return;
    }

    setSubmitting(true);
    setSubmittingLabel(isCreateMode ? "Issuing pass..." : "Admitting...");

    try {
      if (isCreateMode) {
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            data: {
              full_name: fullName.trim(),
            },
          },
        });
        if (error) {
          setMessage({ text: error.message, tone: "error" });
          setSubmitting(false);
          return;
        }
        if (data.session) {
          setAdmittedState({
            title: "Pass issued",
            sub: "ACCOUNT CREATED · ENTERING ARCHIVE",
            canResetView: false,
          });
          onToast?.("Welcome to Cineaste");
          window.setTimeout(() => {
            onSuccess?.();
            onClose();
          }, 700);
        } else {
          setAdmittedState({
            title: "Pass reserved",
            sub: "CHECK YOUR EMAIL TO CONFIRM",
            canResetView: true,
          });
          setSubmitting(false);
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password,
        });
        if (error) {
          if (
            error.message?.includes("email_not_confirmed") ||
            (error as any).code === "email_not_confirmed"
          ) {
            setMessage({
              text: "Please confirm your email inbox first",
              tone: "error",
            });
          } else {
            setMessage({ text: error.message, tone: "error" });
          }
          setSubmitting(false);
          return;
        }
        setAdmittedState({
          title: "Welcome back",
          sub: "ADMITTED · LOADING ARCHIVE",
          canResetView: false,
        });
        onToast?.("Signed in to Cineaste");
        window.setTimeout(() => {
          onSuccess?.();
          onClose();
        }, 700);
      }
    } catch (err: any) {
      setMessage({
        text: err?.message || "Authentication failed",
        tone: "error",
      });
      setSubmitting(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    if (oauthInFlightRef.current || submitting) return;
    setMessage(null);

    const supabase = getBrowserClient();
    if (!supabase || !isConfigured) {
      setMessage({
        text: "Social auth requires an active Supabase connection",
        tone: "error",
      });
      return;
    }

    oauthInFlightRef.current = true;
    setSubmitting(true);
    setSubmittingLabel(`Connecting ${provider === "google" ? "Google" : "GitHub"}...`);

    try {
      const redirectUrl = `${window.location.origin}/auth/callback?next=${encodeURIComponent(
        "/dashboard"
      )}`;
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: redirectUrl },
      });
      if (error) {
        setMessage({ text: error.message, tone: "error" });
        oauthInFlightRef.current = false;
        setSubmitting(false);
        return;
      }
      if (!data?.url) {
        setMessage({
          text: `Unable to start ${provider} sign-in`,
          tone: "error",
        });
        oauthInFlightRef.current = false;
        setSubmitting(false);
      }
    } catch (err: any) {
      setMessage({
        text: err?.message || `Failed to start ${provider} sign-in`,
        tone: "error",
      });
      oauthInFlightRef.current = false;
      setSubmitting(false);
    }
  };

  return (
    <>
      <style>{`
        @keyframes apDriftSlow {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(24px, -18px, 0) scale(1.06); }
        }
        @keyframes apDriftReverse {
          0%, 100% { transform: translate3d(0, 0, 0) scale(1); }
          50% { transform: translate3d(-20px, 22px, 0) scale(0.95); }
        }
        @keyframes apLensFocusIn {
          0% {
            opacity: 0;
            transform: scale(0.95) translateY(8px);
            filter: blur(10px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
            filter: blur(0px);
          }
        }
        .ap-lens-enter {
          animation: apLensFocusIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        .ap-lens-exit {
          opacity: 0;
          transform: scale(0.96) translateY(6px);
          filter: blur(8px);
          pointer-events: none;
          transition: opacity 0.24s ease, transform 0.24s ease, filter 0.24s ease;
        }
        .ap-bokeh-emerald {
          background: radial-gradient(circle, rgba(16, 185, 129, 0.22) 0%, rgba(13, 148, 136, 0.08) 45%, transparent 72%);
          animation: apDriftSlow 16s ease-in-out infinite;
        }
        .ap-bokeh-amber {
          background: radial-gradient(circle, rgba(245, 158, 11, 0.14) 0%, rgba(217, 119, 6, 0.05) 45%, transparent 72%);
          animation: apDriftReverse 20s ease-in-out infinite;
        }
        .ap-bokeh-cool {
          background: radial-gradient(circle, rgba(56, 189, 248, 0.09) 0%, transparent 68%);
          animation: apDriftSlow 24s ease-in-out infinite reverse;
        }
        .ap-film-grain {
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.045'/%3E%3C/svg%3E");
        }
        .ap-ticket-wrapper {
          filter: drop-shadow(0 28px 60px rgba(0, 0, 0, 0.82)) drop-shadow(0 0 1px rgba(255, 255, 255, 0.08));
        }
        .ap-ticket-top {
          background: rgba(14, 16, 21, 0.88);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          -webkit-mask-image:
            radial-gradient(circle 10px at 0 100%, transparent 9.5px, #000 10px),
            radial-gradient(circle 10px at 100% 100%, transparent 9.5px, #000 10px);
          -webkit-mask-composite: destination-in;
          mask-image:
            radial-gradient(circle 10px at 0 100%, transparent 9.5px, #000 10px),
            radial-gradient(circle 10px at 100% 100%, transparent 9.5px, #000 10px);
          mask-composite: intersect;
        }
        .ap-ticket-bottom {
          background: rgba(14, 16, 21, 0.88);
          backdrop-filter: blur(24px);
          -webkit-backdrop-filter: blur(24px);
          -webkit-mask-image:
            radial-gradient(circle 10px at 0 0, transparent 9.5px, #000 10px),
            radial-gradient(circle 10px at 100% 0, transparent 9.5px, #000 10px);
          -webkit-mask-composite: destination-in;
          mask-image:
            radial-gradient(circle 10px at 0 0, transparent 9.5px, #000 10px),
            radial-gradient(circle 10px at 100% 0, transparent 9.5px, #000 10px);
          mask-composite: intersect;
        }
        .ap-projector-glow {
          background: radial-gradient(
            280px circle at var(--ap-mx, 50%) var(--ap-my, 20%),
            rgba(52, 211, 153, 0.095),
            rgba(255, 255, 255, 0.03) 40%,
            transparent 75%
          );
          opacity: var(--ap-glow, 0);
          transition: opacity 0.35s ease;
        }
        .ap-input-well {
          background: rgba(8, 10, 14, 0.78);
          box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.62), 0 0 0 1px rgba(255, 255, 255, 0.06);
          transition: box-shadow 0.2s ease, background-color 0.2s ease;
        }
        .ap-input-well:hover {
          box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.62), 0 0 0 1px rgba(255, 255, 255, 0.11);
        }
        .ap-input-well:focus-within {
          background: rgba(9, 12, 16, 0.94);
          box-shadow:
            inset 0 1px 2px rgba(0, 0, 0, 0.5),
            0 0 0 1px rgba(52, 211, 153, 0.55),
            0 0 16px -4px rgba(52, 211, 153, 0.28);
        }
        .ap-btn-primary {
          background: linear-gradient(180deg, #ffffff 0%, #e4e4e7 100%);
          color: #09090b;
          box-shadow: 0 1px 0 rgba(255, 255, 255, 0.9) inset, 0 8px 20px -6px rgba(255, 255, 255, 0.22);
          transition: transform 0.16s cubic-bezier(0.2, 0.8, 0.2, 1), box-shadow 0.2s ease, opacity 0.2s ease;
        }
        .ap-btn-primary:hover:not(:disabled) {
          transform: translateY(-1px);
          box-shadow: 0 1px 0 rgba(255, 255, 255, 1) inset, 0 12px 24px -6px rgba(52, 211, 153, 0.24);
        }
        .ap-btn-primary:active:not(:disabled) {
          transform: translateY(0) scale(0.99);
        }
        .ap-btn-oauth {
          background: rgba(255, 255, 255, 0.035);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.06), 0 0 0 1px rgba(255, 255, 255, 0.06);
          transition: background-color 0.18s ease, box-shadow 0.18s ease, transform 0.16s ease;
        }
        .ap-btn-oauth:hover:not(:disabled) {
          background: rgba(255, 255, 255, 0.075);
          box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.1), 0 0 0 1px rgba(255, 255, 255, 0.12);
          transform: translateY(-1px);
        }
        .ap-btn-oauth:active:not(:disabled) {
          transform: translateY(0) scale(0.99);
        }
        .ap-field-collapse {
          display: grid;
          grid-template-rows: 0fr;
          opacity: 0;
          transition: grid-template-rows 0.28s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.22s ease, margin 0.28s ease;
        }
        .ap-field-collapse.open {
          grid-template-rows: 1fr;
          opacity: 1;
          margin-bottom: 0.75rem;
        }
        .ap-field-collapse > div {
          overflow: hidden;
        }
        .ap-perforation-line {
          background-image: linear-gradient(to right, rgba(255, 255, 255, 0.14) 45%, transparent 45%);
          background-size: 8px 1px;
          background-repeat: repeat-x;
        }
        @keyframes apSpin {
          to { transform: rotate(360deg); }
        }
        .ap-spin {
          animation: apSpin 0.75s linear infinite;
        }
      `}</style>

      <div
        className="fixed inset-0 z-[120] flex items-center justify-center p-4 bg-[#060709]/80 backdrop-blur-md"
        onClick={(e) => {
          if (e.target === e.currentTarget) requestClose();
        }}
      >
        {/* Atmospheric Darkroom Cinema Backdrop */}
        <div className="fixed inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_rgba(16,20,28,0.35)_0%,_#060709_74%)]" />
          <div className="ap-bokeh-emerald absolute -top-24 -left-16 w-[440px] h-[440px] rounded-full blur-3xl" />
          <div className="ap-bokeh-amber absolute -bottom-28 -right-12 w-[400px] h-[400px] rounded-full blur-3xl" />
          <div className="ap-bokeh-cool absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[300px] rounded-full blur-3xl" />
          <div className="ap-film-grain absolute inset-0" />
        </div>

        {/* Compact Single-Column Cinema Admission Pass Modal */}
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="admission-pass-brand"
          data-testid="admission-pass-modal"
          className={cn(
            "relative z-10 w-full max-w-[368px] text-[#f4f4f5] font-sans antialiased",
            closing ? "ap-lens-exit" : "ap-lens-enter"
          )}
        >
          <div
            ref={ticketRef}
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="ap-ticket-wrapper relative w-full"
          >
            {/* TOP STUB: Header + Credentials Form */}
            <section className="ap-ticket-top relative rounded-t-[22px] overflow-hidden">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent" />
              <div className="ap-projector-glow pointer-events-none absolute inset-0" />

              <div className="relative z-10 px-6 pt-5 pb-6">
                {/* Top Bar: Geometric 'C' Film-Frame Mark + Wordmark + Close Button */}
                <header className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-white/[0.05] flex items-center justify-center shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                        <path
                          d="M17.5 6H7.5C6.67157 6 6 6.67157 6 7.5V16.5C6 17.3284 6.67157 18 7.5 18H17.5"
                          stroke="#F4F4F5"
                          strokeWidth="2.6"
                          strokeLinecap="square"
                        />
                        <path
                          d="M11.5 12H18.5"
                          stroke="#34D399"
                          strokeWidth="2.4"
                          strokeLinecap="square"
                        />
                      </svg>
                    </div>
                    <div className="flex flex-col">
                      <span
                        id="admission-pass-brand"
                        className="text-[12px] font-semibold tracking-[0.22em] text-zinc-100 leading-none"
                      >
                        CINEASTE
                      </span>
                      <span className="font-mono text-[9px] tracking-[0.18em] text-zinc-500 mt-1 uppercase">
                        {isCreateMode ? "NEW MEMBER" : "ADMIT ONE"}
                      </span>
                    </div>
                  </div>

                  <button
                    type="button"
                    data-testid="admission-pass-close"
                    onClick={requestClose}
                    aria-label="Close login modal"
                    className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-500 hover:text-zinc-200 hover:bg-white/[0.07] transition-colors duration-150 focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400/60 cursor-pointer border-0 bg-transparent"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                    >
                      <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                  </button>
                </header>

                {admittedState ? (
                  <div className="py-4 text-center">
                    <div className="w-11 h-11 rounded-full bg-emerald-500/15 flex items-center justify-center mx-auto mb-3.5 shadow-[0_0_24px_rgba(52,211,153,0.22),inset_0_0_0_1px_rgba(52,211,153,0.3)]">
                      <svg
                        className="w-5 h-5 text-emerald-400"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    </div>
                    <p className="text-[15px] font-semibold text-zinc-100 tracking-tight">
                      {admittedState.title}
                    </p>
                    <p className="text-[11.5px] text-zinc-400 mt-1.5 font-mono tracking-[0.06em]">
                      {admittedState.sub}
                    </p>
                    {admittedState.canResetView && (
                      <button
                        type="button"
                        onClick={() => {
                          setAdmittedState(null);
                          setMode("signin");
                        }}
                        className="mt-5 inline-flex items-center justify-center px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] text-[12px] font-medium text-zinc-200 transition-colors cursor-pointer border-0"
                      >
                        Back to sign in
                      </button>
                    )}
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate>
                    {/* Accordion Full Name Field (Create Account mode) */}
                    <div className={cn("ap-field-collapse", isCreateMode && "open")}>
                      <div>
                        <label htmlFor="ap-fullname" className="sr-only">
                          Full name
                        </label>
                        <div className="ap-input-well rounded-xl flex items-center px-3.5 h-11 gap-2.5">
                          <svg
                            className="w-4 h-4 text-zinc-500 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <circle cx="12" cy="8" r="4" />
                            <path d="M20 21a8 8 0 0 0-16 0" />
                          </svg>
                          <input
                            ref={nameInputRef}
                            id="ap-fullname"
                            type="text"
                            autoComplete="name"
                            value={fullName}
                            disabled={submitting}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Full name"
                            className="w-full bg-transparent border-0 text-[13.5px] text-zinc-100 placeholder-zinc-500 focus:outline-none disabled:opacity-50"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      {/* Email Field */}
                      <div>
                        <label htmlFor="ap-email" className="sr-only">
                          Email
                        </label>
                        <div className="ap-input-well rounded-xl flex items-center px-3.5 h-11 gap-2.5">
                          <svg
                            className="w-4 h-4 text-zinc-500 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="20" height="16" x="2" y="4" rx="2" />
                            <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                          </svg>
                          <input
                            ref={emailInputRef}
                            id="ap-email"
                            type="email"
                            autoComplete="email"
                            autoFocus
                            required
                            value={email}
                            disabled={submitting}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="Email"
                            className="w-full bg-transparent border-0 text-[13.5px] text-zinc-100 placeholder-zinc-500 focus:outline-none disabled:opacity-50"
                          />
                        </div>
                      </div>

                      {/* Password Field + Eye Toggle + Subtle Forgot? */}
                      <div>
                        <label htmlFor="ap-password" className="sr-only">
                          Password
                        </label>
                        <div className="ap-input-well rounded-xl flex items-center px-3.5 h-11 gap-2.5">
                          <svg
                            className="w-4 h-4 text-zinc-500 shrink-0"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
                            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                          </svg>
                          <input
                            ref={passwordInputRef}
                            id="ap-password"
                            type={showPassword ? "text" : "password"}
                            autoComplete={isCreateMode ? "new-password" : "current-password"}
                            required
                            value={password}
                            disabled={submitting}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password"
                            className="w-full bg-transparent border-0 text-[13.5px] text-zinc-100 placeholder-zinc-500 focus:outline-none disabled:opacity-50"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            aria-label={showPassword ? "Hide password" : "Show password"}
                            className="text-zinc-500 hover:text-zinc-300 transition-colors p-1 -mr-1 focus:outline-none cursor-pointer border-0 bg-transparent"
                          >
                            {showPassword ? (
                              <svg
                                className="w-4 h-4"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.75"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c6.5 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3.5 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                                <line x1="2" x2="22" y1="2" y2="22" />
                              </svg>
                            ) : (
                              <svg
                                className="w-4 h-4"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.75"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              >
                                <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
                                <circle cx="12" cy="12" r="3" />
                              </svg>
                            )}
                          </button>
                        </div>

                        <div className="flex items-center justify-between mt-2 px-0.5 min-h-[18px] gap-2">
                          <p
                            role={message?.tone === "error" ? "alert" : "status"}
                            className={cn(
                              "text-[11.5px] leading-snug pr-1",
                              message?.tone === "success"
                                ? "text-emerald-400/90"
                                : "text-amber-400/90"
                            )}
                          >
                            {message?.text || ""}
                          </p>
                          <button
                            type="button"
                            onClick={handleForgot}
                            disabled={submitting}
                            className={cn(
                              "text-[11.5px] text-zinc-500 hover:text-emerald-400 transition-colors shrink-0 ml-auto focus:outline-none cursor-pointer border-0 bg-transparent",
                              isCreateMode && "invisible"
                            )}
                          >
                            Forgot?
                          </button>
                        </div>
                      </div>

                      {/* Primary CTA (Clean, NO arrows) */}
                      <button
                        type="submit"
                        disabled={submitting}
                        data-testid="admission-pass-submit"
                        className="ap-btn-primary w-full h-11 rounded-xl text-[13.5px] font-semibold tracking-[-0.01em] flex items-center justify-center gap-2 mt-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70 disabled:opacity-65 cursor-pointer border-0"
                      >
                        {submitting ? (
                          <>
                            <svg
                              className="w-4 h-4 ap-spin text-zinc-900"
                              viewBox="0 0 24 24"
                              fill="none"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="3"
                              />
                              <path
                                className="opacity-90"
                                fill="currentColor"
                                d="M4 12a8 8 0 0 1 8-8v3a5 5 0 0 0-5 5H4z"
                              />
                            </svg>
                            <span>{submittingLabel}</span>
                          </>
                        ) : (
                          <span>{isCreateMode ? "Create pass" : "Sign in"}</span>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </section>

            {/* TICKET PERFORATION SEAM */}
            <div
              className="relative h-0 flex items-center justify-center z-20 pointer-events-none"
              aria-hidden="true"
            >
              <div className="w-[calc(100%-34px)] h-px ap-perforation-line" />
            </div>

            {/* BOTTOM STUB: OAuth Row + Minimal Footer */}
            <section className="ap-ticket-bottom relative rounded-b-[22px] overflow-hidden">
              <div className="ap-projector-glow pointer-events-none absolute inset-0" />

              <div className="relative z-10 px-6 pt-5 pb-5">
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={submitting}
                    data-testid="admission-pass-google"
                    onClick={() => handleOAuth("google")}
                    className="ap-btn-oauth h-10 rounded-xl flex items-center justify-center gap-2 text-[13px] font-medium text-zinc-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400/60 disabled:opacity-50 cursor-pointer border-0"
                  >
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#EA4335"
                        d="M12 5.04c1.62 0 3.07.56 4.21 1.65l3.15-3.15C17.45 1.77 14.97 1 12 1 7.39 1 3.44 3.64 1.56 7.49l3.67 2.85C6.1 7.72 8.81 5.04 12 5.04z"
                      />
                      <path
                        fill="#4285F4"
                        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58l3.7 2.87c2.16-1.99 3.72-4.92 3.72-8.69z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.23 14.66A6.97 6.97 0 0 1 4.86 12c0-.93.16-1.83.37-2.66L1.56 6.49A11.01 11.01 0 0 0 1 12c0 1.78.43 3.46 1.19 4.95l3.04-2.29z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 23c3.24 0 5.95-1.07 7.94-2.91l-3.7-2.87c-1.08.72-2.45 1.16-4.24 1.16-3.19 0-5.9-2.15-6.86-5.04l-3.67 2.85C3.44 20.36 7.39 23 12 23z"
                      />
                    </svg>
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    disabled={submitting}
                    data-testid="admission-pass-github"
                    onClick={() => handleOAuth("github")}
                    className="ap-btn-oauth h-10 rounded-xl flex items-center justify-center gap-2 text-[13px] font-medium text-zinc-200 focus:outline-none focus-visible:ring-1 focus-visible:ring-emerald-400/60 disabled:opacity-50 cursor-pointer border-0"
                  >
                    <svg
                      className="w-4 h-4 text-white shrink-0"
                      viewBox="0 0 24 24"
                      fill="currentColor"
                      aria-hidden="true"
                    >
                      <path
                        fillRule="evenodd"
                        clipRule="evenodd"
                        d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0 1 12 6.844a9.59 9.59 0 0 1 2.504.337c1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.02 10.02 0 0 0 22 12.017C22 6.484 17.522 2 12 2Z"
                      />
                    </svg>
                    <span>GitHub</span>
                  </button>
                </div>

                <footer className="mt-4 text-center">
                  <p className="text-[12px] text-zinc-500 m-0">
                    {isCreateMode ? "Have an account?" : "No account?"}{" "}
                    <button
                      type="button"
                      data-testid="admission-pass-mode-toggle"
                      disabled={submitting}
                      onClick={handleToggleMode}
                      className="text-zinc-200 hover:text-emerald-400 font-medium ml-0.5 transition-colors focus:outline-none cursor-pointer border-0 bg-transparent"
                    >
                      {isCreateMode ? "Sign in" : "Create one"}
                    </button>
                  </p>
                </footer>
              </div>
            </section>
          </div>
        </div>
      </div>
    </>
  );
}
