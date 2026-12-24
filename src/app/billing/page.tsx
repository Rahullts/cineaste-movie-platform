"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CreditCard,
  Loader2,
  Printer,
  QrCode,
  Receipt,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useUser, CINEASTE_PLANS } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import type { SubscriptionPlanId } from "@/types";

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const RECEIPTS_STORAGE_KEY = "cineaste_preview_receipts_v1";

interface BillingReceipt {
  id: string;
  date: string;
  plan: string;
  method: string;
  amount: number;
  status: string;
}

const PLAN_META: Record<
  SubscriptionPlanId,
  {
    passTitle: string;
    passSubtitle: string;
    foilColor: string;
    glow: string;
    popular?: boolean;
    annualMonthly: number;
    annualTotal: number;
    materialBg: string;
  }
> = {
  free: {
    passTitle: "CINÉASTE STANDARD",
    passSubtitle: "STANDARD ACCESS · ₹0",
    foilColor: "#B5B8AE",
    glow: "rgba(181, 184, 174, 0.16)",
    annualMonthly: 0,
    annualTotal: 0,
    materialBg: "linear-gradient(135deg, #171B17 0%, #10120F 55%, #1D221D 100%)",
  },
  pro: {
    passTitle: "CINÉASTE PRO",
    passSubtitle: "PATRON SCREENING PASS",
    foilColor: "#DEC392",
    glow: "rgba(222, 195, 146, 0.25)",
    popular: true,
    annualMonthly: 249,
    annualTotal: 2988,
    materialBg: "linear-gradient(135deg, #1C1810 0%, #10120F 48%, #241D12 100%)",
  },
  premium: {
    passTitle: "CINÉASTE AUTEUR",
    passSubtitle: "ALL-ACCESS VAULT",
    foilColor: "#E2D9F3",
    glow: "rgba(167, 139, 250, 0.22)",
    annualMonthly: 499,
    annualTotal: 5988,
    materialBg: "linear-gradient(135deg, #12101B 0%, #10120F 46%, #1C162B 100%)",
  },
};

function Interactive3DPass({
  planId,
  billingCycle,
  displayName,
  handle,
  reducedMotion,
}: {
  planId: SubscriptionPlanId;
  billingCycle: "monthly" | "annual";
  displayName: string;
  handle: string;
  reducedMotion: boolean;
}) {
  const [tilt, setTilt] = React.useState({ rx: 0, ry: 0 });
  const [glare, setGlare] = React.useState({ x: 50, y: 30 });
  const meta = PLAN_META[planId];
  const basePlan = CINEASTE_PLANS[planId];
  const price = billingCycle === "annual" ? meta.annualMonthly : basePlan.price;

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: Number(((0.5 - py) * 14).toFixed(2)),
      ry: Number(((px - 0.5) * 16).toFixed(2)),
    });
    setGlare({ x: Math.round(px * 100), y: Math.round(py * 100) });
  };

  return (
    <div
      className="relative w-full max-w-[430px] mx-auto select-none"
      style={{ perspective: "1100px" }}
      onMouseMove={handleMove}
      onMouseLeave={() => {
        setTilt({ rx: 0, ry: 0 });
        setGlare({ x: 50, y: 30 });
      }}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-6 rounded-[36px] blur-3xl transition-all duration-700 opacity-70"
        style={{ background: meta.glow }}
      />
      <div
        className="relative aspect-[1.6/1] w-full rounded-[26px] overflow-hidden p-6 sm:p-7 flex flex-col justify-between transition-transform duration-200 ease-out"
        style={{
          background: meta.materialBg,
          boxShadow: `0 38px 90px -20px rgba(0,0,0,0.95), 0 0 70px -26px ${meta.glow}, inset 0 1px 0 rgba(242,240,232,0.16)`,
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
          transformStyle: "preserve-3d",
        }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background: `radial-gradient(circle 220px at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.14), transparent 70%)`,
          }}
        />
        <div className="relative z-10 flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: meta.foilColor, boxShadow: `0 0 12px ${meta.foilColor}` }}
              />
              <span
                className="font-heading text-[11px] font-bold tracking-[0.22em] uppercase"
                style={{ color: meta.foilColor }}
              >
                {meta.passTitle}
              </span>
            </div>
            <div className="mt-1 text-[10px] tracking-[0.16em] uppercase text-muted-foreground">
              {meta.passSubtitle}
            </div>
          </div>
          <span className="font-heading italic text-base tracking-wide" style={{ color: meta.foilColor }}>
            70mm
          </span>
        </div>

        <div className="relative z-10 my-auto flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
              {displayName || "Collector"}
            </div>
            <div className="text-[11px] text-muted-foreground mt-0.5 truncate">
              @{handle || "guest"}
            </div>
          </div>
          <div className="text-right shrink-0">
            <div
              className="font-heading text-2xl sm:text-3xl font-bold tracking-tight tabular-nums"
              style={{ color: meta.foilColor }}
            >
              ₹{price}
            </div>
            <div className="text-[9.5px] uppercase tracking-[0.16em] text-muted-foreground">
              {price === 0 ? "Forever" : billingCycle === "annual" ? "/ mo · annual" : "/ month"}
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-[10px] tracking-[0.2em] uppercase text-muted-foreground">
          <span>NO. 085 · 2026</span>
          <span className="text-brand font-semibold">CINÉASTE VAULT</span>
        </div>
      </div>
    </div>
  );
}

export default function BillingPage() {
  const { user, isAuthenticated, updateSubscription, openAuthModal } = useUser();
  const currentPlan: SubscriptionPlanId = user.subscription.plan || "free";

  const [billingCycle, setBillingCycle] = React.useState<"monthly" | "annual">("monthly");
  const [selectedPlanId, setSelectedPlanId] = React.useState<SubscriptionPlanId>(
    currentPlan === "free" ? "pro" : currentPlan
  );
  const [hoveredPlanId, setHoveredPlanId] = React.useState<SubscriptionPlanId | null>(null);
  const [payMethod, setPayMethod] = React.useState<"upi" | "card">("upi");
  const [upiApp, setUpiApp] = React.useState("GPay");
  const [upiId, setUpiId] = React.useState("");
  const [showQr, setShowQr] = React.useState(false);
  const [cardName, setCardName] = React.useState(user.display_name || "");
  const [cardNum, setCardNum] = React.useState("");
  const [cardExp, setCardExp] = React.useState("");
  const [cardCvv, setCardCvv] = React.useState("");
  const [verifying, setVerifying] = React.useState(false);
  const [notice, setNotice] = React.useState<{ text: string; type: "success" | "error" } | null>(null);
  const [receipts, setReceipts] = React.useState<BillingReceipt[]>([
    {
      id: "CIN-2026-INIT",
      date: user.member_since || "2026",
      plan: `${CINEASTE_PLANS[currentPlan].name} Tier`,
      method: "No Charge",
      amount: 0,
      status: "Active",
    },
  ]);
  const [receiptsOpen, setReceiptsOpen] = React.useState(false);
  const [printReceipt, setPrintReceipt] = React.useState<BillingReceipt | null>(null);
  const checkoutRef = React.useRef<HTMLElement>(null);

  React.useEffect(() => {
    setCardName(user.display_name || "");
  }, [user.display_name]);

  React.useEffect(() => {
    try {
      const raw = localStorage.getItem(RECEIPTS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) setReceipts(parsed);
      }
    } catch {}
  }, []);

  const planOrder: SubscriptionPlanId[] = ["free", "pro", "premium"];
  const selectedPlan = CINEASTE_PLANS[selectedPlanId];
  const selectedMeta = PLAN_META[selectedPlanId];
  const previewPlanId = hoveredPlanId || selectedPlanId;
  const selectedPrice =
    billingCycle === "annual" ? selectedMeta.annualMonthly : selectedPlan.price;
  const gstAmount = selectedPrice > 0 ? Math.round(selectedPrice - selectedPrice / 1.18) : 0;
  const baseSubtotal = selectedPrice - gstAmount;

  const cleanCardDigits = cardNum.replace(/\D/g, "");
  const cardBrand = cleanCardDigits.startsWith("4")
    ? "VISA"
    : cleanCardDigits.startsWith("5")
      ? "MASTERCARD"
      : cleanCardDigits.startsWith("6")
        ? "RUPAY"
        : null;

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (selectedPlanId === "free") {
      updateSubscription({ plan: "free", status: "active" });
      setNotice({ text: "Switched to the Free plan.", type: "success" });
      return;
    }

    if (!isAuthenticated) {
      openAuthModal();
      setNotice({ text: "Please sign in first to update your membership.", type: "error" });
      return;
    }

    if (payMethod === "upi" && !showQr) {
      if (!UPI_REGEX.test(upiId.trim())) {
        setNotice({ text: "Enter a valid UPI ID (for example: name@upi).", type: "error" });
        return;
      }
    } else if (payMethod === "card") {
      if (cleanCardDigits.length < 12 || !cardExp.trim() || cardCvv.trim().length < 3) {
        setNotice({ text: "Enter valid card number, expiry date, and CVV.", type: "error" });
        return;
      }
    }

    setVerifying(true);
    await new Promise((r) => setTimeout(r, 650));
    setVerifying(false);

    // Honest preview checkout — never claims a real bank charge occurred
    updateSubscription({ plan: selectedPlanId, status: "active" });
    const newReceipt: BillingReceipt = {
      id: `CIN-2026-${Math.floor(1200 + Math.random() * 8799)}`,
      date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }),
      plan: `${selectedMeta.passTitle} (${billingCycle === "annual" ? "Annual" : "Monthly"})`,
      method:
        payMethod === "upi"
          ? `UPI · ${showQr ? `${upiApp} QR` : upiId.trim()}`
          : `${cardBrand || "Card"} •••• ${cleanCardDigits.slice(-4)}`,
      amount: selectedPrice,
      status: "Preview (No Charge)",
    };
    setReceipts((prev) => {
      const next = [newReceipt, ...prev];
      try {
        localStorage.setItem(RECEIPTS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
    setUpiId("");
    setCardNum("");
    setCardExp("");
    setCardCvv("");
    setNotice({
      text: `${selectedPlan.name} plan selected in preview mode. No real charge was made.`,
      type: "success",
    });
  };

  return (
    <AppShell>
      <div className="mx-auto max-w-6xl py-6 sm:py-10 space-y-14 sm:space-y-16 pb-28">
        {/* Floating Account Capsule Switcher */}
        <div className="flex justify-center">
          <nav
            aria-label="Account Views"
            className="inline-flex items-center rounded-full bg-card/90 p-1 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.85)]"
          >
            {[
              { href: "/profile", label: "My Profile", active: false },
              { href: "/settings", label: "Settings", active: false },
              { href: "/billing", label: "Plans & Billing", active: true },
            ].map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "rounded-full px-4 sm:px-5 py-1.5 text-xs font-semibold transition-all",
                  item.active
                    ? "bg-foreground text-background shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        {/* 1. HERO INTERACTIVE 3D METALLIC PASS STAGE */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full bg-card px-3.5 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.18em] text-brand">
              <Sparkles className="h-3 w-3" />
              <span>The Cinéaste Patron Pass</span>
            </div>

            <h1 className="font-heading text-4xl sm:text-5xl font-extrabold tracking-tight leading-[1.08] text-foreground">
              Elevate Your <span className="text-brand">Screening Room</span>
            </h1>

            <p className="text-sm sm:text-base text-text-secondary leading-relaxed max-w-lg">
              Unlock unlimited curated vaults, discovery filters, and instant sync across your cinema life. Hover any tier to preview your pass.
            </p>

            <div className="inline-flex items-center rounded-full bg-card p-1 shadow-[0_12px_30px_-14px_rgba(0,0,0,0.85)]">
              {[
                { id: "monthly" as const, label: "Monthly" },
                { id: "annual" as const, label: "Annual · Save 17%" },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={billingCycle === opt.id}
                  onClick={() => setBillingCycle(opt.id)}
                  className={cn(
                    "rounded-full px-5 py-2 text-xs font-semibold transition-all cursor-pointer",
                    billingCycle === opt.id
                      ? "bg-brand text-brand-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6">
            <Interactive3DPass
              planId={previewPlanId}
              billingCycle={billingCycle}
              displayName={user.display_name || "Film Enthusiast"}
              handle={user.handle || "guest"}
              reducedMotion={Boolean(user.settings?.reduce_motion)}
            />
          </div>
        </section>

        {/* 2. BORDERLESS 3-COLUMN MONOLITH TIER SELECTOR */}
        <section aria-label="Choose a Plan" className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
          {planOrder.map((planId) => {
            const plan = CINEASTE_PLANS[planId];
            const meta = PLAN_META[planId];
            const isSelected = selectedPlanId === planId;
            const isCurrent = currentPlan === planId;
            const price = billingCycle === "annual" ? meta.annualMonthly : plan.price;

            return (
              <div
                key={planId}
                role="button"
                tabIndex={0}
                onMouseEnter={() => setHoveredPlanId(planId)}
                onMouseLeave={() => setHoveredPlanId(null)}
                onClick={() => {
                  setSelectedPlanId(planId);
                  checkoutRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
                }}
                onKeyDown={(e) => e.key === "Enter" && setSelectedPlanId(planId)}
                className={cn(
                  "relative flex flex-col justify-between rounded-[26px] p-7 sm:p-8 cursor-pointer transition-all duration-300",
                  isSelected
                    ? "bg-elevated -translate-y-1.5 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.95)]"
                    : "bg-card/85 hover:bg-card hover:-translate-y-1 shadow-[0_24px_60px_-22px_rgba(0,0,0,0.88)]"
                )}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 min-h-[26px]">
                    <h2 className="font-heading text-xl font-bold text-foreground">{plan.name}</h2>
                    {isCurrent ? (
                      <span className="rounded-full bg-interactive px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Current
                      </span>
                    ) : meta.popular ? (
                      <span className="rounded-full bg-foreground px-3 py-0.5 text-[10px] font-bold uppercase tracking-wider text-background">
                        Most Popular
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 text-xs text-muted-foreground min-h-[32px]">{plan.tagline}</p>
                  <div className="mt-6 flex items-baseline gap-1.5">
                    <span className="font-heading text-4xl font-bold tracking-tight text-foreground tabular-nums">
                      ₹{price}
                    </span>
                    <span className="text-xs text-muted-foreground">/month</span>
                  </div>
                  <div className="mt-1 h-4 text-[11px] text-brand font-medium">
                    {billingCycle === "annual" && meta.annualTotal > 0
                      ? `Billed ₹${meta.annualTotal.toLocaleString("en-IN")}/year`
                      : price === 0
                        ? "Free forever"
                        : "Billed monthly in INR"}
                  </div>

                  <ul className="mt-7 space-y-3">
                    {plan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2.5 text-xs text-foreground/85">
                        <Check
                          className={cn(
                            "h-3.5 w-3.5 shrink-0 mt-0.5",
                            isSelected ? "text-brand" : "text-muted-foreground"
                          )}
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedPlanId(planId);
                  }}
                  className={cn(
                    "mt-8 w-full rounded-full py-3 text-xs font-bold tracking-wide transition-all cursor-pointer",
                    isSelected
                      ? "bg-brand text-brand-foreground"
                      : "bg-interactive text-foreground hover:bg-foreground hover:text-background"
                  )}
                >
                  {isCurrent && isSelected
                    ? "Current Active Plan"
                    : isSelected
                      ? `Selected · ${plan.name}`
                      : `Select ${plan.name}`}
                </button>
              </div>
            );
          })}
        </section>

        {/* 3. IMMERSIVE VAULT CHECKOUT STAGE */}
        <section
          ref={checkoutRef}
          className="rounded-[30px] bg-card p-6 sm:p-9 shadow-[0_32px_90px_-22px_rgba(0,0,0,0.95)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8">
            <div>
              <h2 className="font-heading text-2xl font-bold text-foreground">Vault Checkout</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Instant pass preview · No real bank charge
              </p>
            </div>
            <span className="rounded-full bg-elevated px-3.5 py-1.5 text-[10px] font-bold uppercase tracking-[0.16em] text-brand">
              Preview Mode · No Real Charge
            </span>
          </div>

          {notice && (
            <div
              role="status"
              className={cn(
                "mb-6 rounded-2xl px-4 py-3 text-xs font-medium",
                notice.type === "success"
                  ? "bg-brand/15 text-brand"
                  : "bg-rose-500/15 text-rose-300"
              )}
            >
              {notice.text}
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 rounded-[22px] bg-elevated p-6 space-y-5">
              <div className="flex items-center justify-between gap-2">
                <span className="rounded-full bg-brand/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-brand">
                  {selectedMeta.passTitle}
                </span>
                <span className="text-xs text-muted-foreground capitalize">{billingCycle}</span>
              </div>

              <div className="space-y-2.5 text-xs">
                <div className="flex justify-between text-muted-foreground">
                  <span>Membership Subtotal</span>
                  <span className="text-foreground tabular-nums">₹{baseSubtotal}</span>
                </div>
                <div className="flex justify-between text-muted-foreground">
                  <span>GST (18% included)</span>
                  <span className="text-foreground tabular-nums">₹{gstAmount}</span>
                </div>
                <div className="pt-3 flex items-baseline justify-between">
                  <span className="text-sm font-semibold text-foreground">Total Due</span>
                  <span className="font-heading text-2xl font-bold text-brand tabular-nums">
                    ₹{selectedPrice}
                    <span className="text-xs font-normal text-muted-foreground">/mo</span>
                  </span>
                </div>
              </div>

              <div className="rounded-2xl bg-card p-4 space-y-1.5 text-[11.5px] text-muted-foreground">
                <div className="font-semibold text-foreground">Perks Included</div>
                <div>{selectedPlan.features.slice(0, 3).join(" · ")}</div>
              </div>
            </div>

            <form onSubmit={handleCheckoutSubmit} className="lg:col-span-7 space-y-6">
              {selectedPlanId !== "free" && (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="inline-flex rounded-full bg-elevated p-1">
                      {[
                        { id: "upi" as const, label: "UPI Instant", Icon: Smartphone },
                        { id: "card" as const, label: "Card", Icon: CreditCard },
                      ].map(({ id, label, Icon }) => (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setPayMethod(id)}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                            payMethod === id
                              ? "bg-interactive text-foreground"
                              : "text-muted-foreground hover:text-foreground"
                          )}
                        >
                          <Icon className="h-3.5 w-3.5" />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>

                    {payMethod === "upi" && (
                      <button
                        type="button"
                        onClick={() => setShowQr((v) => !v)}
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer",
                          showQr
                            ? "bg-brand/15 text-brand"
                            : "bg-elevated text-muted-foreground hover:text-foreground"
                        )}
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        <span>{showQr ? "Enter UPI ID" : "Scan QR"}</span>
                      </button>
                    )}
                  </div>

                  {payMethod === "upi" ? (
                    showQr ? (
                      <div className="flex flex-col sm:flex-row items-center gap-6 rounded-[22px] bg-elevated p-6">
                        <div className="h-28 w-28 shrink-0 rounded-2xl bg-[#F2F0E8] p-2.5">
                          <svg viewBox="0 0 100 100" className="h-full w-full" fill="#10120F">
                            <rect x="6" y="6" width="26" height="26" rx="3" />
                            <rect x="11" y="11" width="16" height="16" fill="#F2F0E8" rx="1.5" />
                            <rect x="15" y="15" width="8" height="8" rx="1" />
                            <rect x="68" y="6" width="26" height="26" rx="3" />
                            <rect x="73" y="11" width="16" height="16" fill="#F2F0E8" rx="1.5" />
                            <rect x="77" y="15" width="8" height="8" rx="1" />
                            <rect x="6" y="68" width="26" height="26" rx="3" />
                            <rect x="11" y="73" width="16" height="16" fill="#F2F0E8" rx="1.5" />
                            <rect x="15" y="77" width="8" height="8" rx="1" />
                            <rect x="40" y="10" width="8" height="8" />
                            <rect x="52" y="18" width="8" height="8" />
                            <rect x="40" y="38" width="20" height="20" rx="3" />
                            <rect x="45" y="43" width="10" height="10" fill="#F2F0E8" rx="1" />
                            <rect x="10" y="44" width="12" height="8" />
                            <rect x="68" y="44" width="10" height="14" />
                            <rect x="42" y="68" width="10" height="10" />
                            <rect x="60" y="68" width="14" height="8" />
                            <rect x="80" y="70" width="12" height="12" />
                          </svg>
                        </div>
                        <div className="space-y-1.5 text-center sm:text-left">
                          <div className="font-heading text-base font-bold text-foreground">
                            Preview UPI QR
                          </div>
                          <p className="text-xs text-muted-foreground leading-relaxed">
                            Preview-mode authorization only — no real bank transaction occurs.
                          </p>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-wrap gap-2">
                          {["GPay", "PhonePe", "Paytm", "BHIM"].map((app) => (
                            <button
                              key={app}
                              type="button"
                              onClick={() => setUpiApp(app)}
                              className={cn(
                                "rounded-full px-4 py-2 text-xs font-semibold transition-all cursor-pointer",
                                upiApp === app
                                  ? "bg-foreground text-background"
                                  : "bg-elevated text-muted-foreground hover:text-foreground"
                              )}
                            >
                              {app}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={upiId}
                          onChange={(e) => setUpiId(e.target.value)}
                          placeholder="yourname@upi"
                          className="w-full rounded-2xl bg-background px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                    )
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-6 gap-3.5">
                      <div className="sm:col-span-6">
                        <input
                          type="text"
                          value={cardName}
                          onChange={(e) => setCardName(e.target.value)}
                          placeholder="Cardholder Name"
                          className="w-full rounded-2xl bg-background px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                      <div className="sm:col-span-6 relative">
                        <input
                          type="text"
                          maxLength={19}
                          value={cardNum}
                          onChange={(e) => setCardNum(e.target.value)}
                          placeholder="4242 •••• •••• 4242 (Preview only)"
                          className="w-full rounded-2xl bg-background px-4 py-3.5 pr-24 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                        {cardBrand && (
                          <span className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-full bg-elevated px-2.5 py-0.5 text-[10px] font-bold tracking-wider text-brand">
                            {cardBrand}
                          </span>
                        )}
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="text"
                          maxLength={5}
                          value={cardExp}
                          onChange={(e) => setCardExp(e.target.value)}
                          placeholder="MM / YY"
                          className="w-full rounded-2xl bg-background px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                      <div className="sm:col-span-3">
                        <input
                          type="password"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="CVV"
                          className="w-full rounded-2xl bg-background px-4 py-3.5 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-brand"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}

              <button
                type="submit"
                disabled={verifying || (selectedPlanId === currentPlan && selectedPlanId !== "free")}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-brand text-brand-foreground py-4 text-xs sm:text-sm font-bold tracking-wide transition-all cursor-pointer disabled:opacity-50 hover:brightness-110"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Updating Plan...</span>
                  </>
                ) : selectedPlanId === "free" ? (
                  <span>Switch to Free Plan</span>
                ) : selectedPlanId === currentPlan ? (
                  <span>Current Active Plan</span>
                ) : (
                  <span>
                    Select {selectedPlan.name} Pass — ₹{selectedPrice}/mo
                  </span>
                )}
              </button>
            </form>
          </div>

          <div className="mt-8 flex justify-center">
            <button
              type="button"
              onClick={() => setReceiptsOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-elevated px-5 py-2 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
            >
              <Receipt className="h-3.5 w-3.5" />
              <span>View Billing History &amp; Receipts ({receipts.length})</span>
            </button>
          </div>
        </section>

        {/* Receipts Modal */}
        {receiptsOpen && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            onClick={() => {
              setReceiptsOpen(false);
              setPrintReceipt(null);
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-lg rounded-[28px] bg-card p-6 sm:p-7 space-y-5 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-lg font-bold text-foreground">
                  {printReceipt ? `Receipt · ${printReceipt.id}` : "Billing History & Receipts"}
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    if (printReceipt) setPrintReceipt(null);
                    else setReceiptsOpen(false);
                  }}
                  className="p-2 rounded-full text-muted-foreground hover:text-foreground cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {printReceipt ? (
                <div className="space-y-5">
                  <div className="rounded-2xl bg-elevated p-5 space-y-2.5 text-xs">
                    <div className="flex justify-between text-muted-foreground">
                      <span>Member</span>
                      <span className="text-foreground font-semibold">
                        {user.display_name || "Guest"} (@{user.handle || "guest"})
                      </span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Date</span>
                      <span className="text-foreground">{printReceipt.date}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Plan</span>
                      <span className="text-foreground">{printReceipt.plan}</span>
                    </div>
                    <div className="flex justify-between text-muted-foreground">
                      <span>Method</span>
                      <span className="text-foreground">{printReceipt.method}</span>
                    </div>
                    <div className="flex justify-between pt-2 text-sm font-bold">
                      <span className="text-foreground">Total (Preview)</span>
                      <span className="text-brand">₹{printReceipt.amount}</span>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => window.print?.()}
                      className="inline-flex items-center gap-2 rounded-full bg-brand text-brand-foreground px-5 py-2.5 text-xs font-bold cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print Receipt</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-80 overflow-y-auto no-scrollbar">
                  {receipts.map((rec) => (
                    <div
                      key={rec.id}
                      className="flex items-center justify-between gap-3 rounded-2xl bg-elevated p-4"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-foreground truncate">{rec.plan}</div>
                        <div className="text-[11px] text-muted-foreground mt-0.5">
                          {rec.date} · {rec.method}
                        </div>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-heading text-sm font-bold text-brand tabular-nums">
                          ₹{rec.amount}
                        </span>
                        <button
                          type="button"
                          onClick={() => setPrintReceipt(rec)}
                          className="rounded-full bg-interactive px-3 py-1.5 text-[11px] font-semibold text-foreground cursor-pointer"
                        >
                          View
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
