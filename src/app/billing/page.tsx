"use client";

import * as React from "react";
import Link from "next/link";
import {
  CreditCard,
  Check,
  ShieldCheck,
  ArrowRight,
  Info,
  UserCheck,
  Settings as SettingsIcon,
  Crown,
  Zap,
  Landmark,
  Smartphone,
  Lock,
  FileCheck2,
  Receipt,
  Download,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useUser, CINEASTE_PLANS } from "@/lib/user-context";
import {
  getBillingMandateStorageKey,
  getBillingReceiptsStorageKey,
} from "@/lib/library-storage";
import { cn } from "@/lib/utils";
import type { SubscriptionPlanId } from "@/types";

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;

export default function BillingPage() {
  const { user, isAuthenticated, updateSubscription, openAuthModal } = useUser();
  const currentPlan = user.subscription.plan || "free";

  const [billingCycle, setBillingCycle] = React.useState<"monthly" | "annual">("monthly");
  const [selectedPlanForCheckout, setSelectedPlanForCheckout] =
    React.useState<SubscriptionPlanId>(currentPlan === "free" ? "pro" : currentPlan);

  // Loaded mandate + transactions + server mode
  const [mandate, setMandate] = React.useState<any>(null);
  const [transactions, setTransactions] = React.useState<any[]>([]);
  const [gatewayMode, setGatewayMode] = React.useState<"sandbox" | "live">("sandbox");
  const [hasPasswordProvider, setHasPasswordProvider] = React.useState(true);

  // Interactive KYC & Payment Authorization Studio Form State
  const [method, setMethod] = React.useState<"upi" | "bank_mandate">("upi");
  const [kycFullName, setKycFullName] = React.useState(
    isAuthenticated && user.display_name && !/guest/i.test(user.display_name)
      ? user.display_name
      : ""
  );
  const [kycPan, setKycPan] = React.useState("");
  const [kycDob, setKycDob] = React.useState("");
  const [kycCity, setKycCity] = React.useState("");
  const [kycPinCode, setKycPinCode] = React.useState("");

  const [upiVpa, setUpiVpa] = React.useState("");
  const [bankName, setBankName] = React.useState("");
  const [ifscCode, setIfscCode] = React.useState("");
  const [accountNumber, setAccountNumber] = React.useState("");

  const [accountPassword, setAccountPassword] = React.useState("");
  const [mandatePin, setMandatePin] = React.useState("");
  const [showAuthSecret, setShowAuthSecret] = React.useState(false);
  const [consentAccepted, setConsentAccepted] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [notice, setNotice] = React.useState<{
    text: string;
    type: "success" | "info" | "error";
  } | null>(null);

  const uidScope = isAuthenticated && user.id && !user.id.startsWith("guest-") ? user.id : null;

  React.useEffect(() => {
    try {
      const mRaw = localStorage.getItem(getBillingMandateStorageKey(uidScope));
      const txRaw = localStorage.getItem(getBillingReceiptsStorageKey(uidScope));
      if (mRaw) {
        const parsed = JSON.parse(mRaw);
        setMandate(parsed);
        if (parsed.method) setMethod(parsed.method);
        if (parsed.upi_vpa) setUpiVpa(parsed.upi_vpa);
        if (parsed.bank_name) setBankName(parsed.bank_name);
        if (parsed.ifsc_code) setIfscCode(parsed.ifsc_code);
        if (parsed.kyc_full_name) setKycFullName(parsed.kyc_full_name);
        if (parsed.kyc_city) setKycCity(parsed.kyc_city);
        if (parsed.kyc_pin_code) setKycPinCode(parsed.kyc_pin_code);
      }
      if (txRaw) {
        setTransactions(JSON.parse(txRaw));
      }
    } catch {}

    fetch("/api/billing/authorize")
      .then((r) => r.json())
      .then((data) => {
        if (data?.gatewayMode) setGatewayMode(data.gatewayMode);
        if (typeof data?.hasPasswordProvider === "boolean") {
          setHasPasswordProvider(data.hasPasswordProvider);
        }
        if (data?.mandate) {
          setMandate(data.mandate);
          try {
            localStorage.setItem(getBillingMandateStorageKey(uidScope), JSON.stringify(data.mandate));
          } catch {}
        }
        if (Array.isArray(data?.transactions) && data.transactions.length > 0) {
          setTransactions(data.transactions);
          try {
            localStorage.setItem(
              getBillingReceiptsStorageKey(uidScope),
              JSON.stringify(data.transactions)
            );
          } catch {}
        }
      })
      .catch(() => {});
  }, [uidScope]);

  const computeAmountInr = (planId: SubscriptionPlanId) => {
    const base = CINEASTE_PLANS[planId].price;
    return billingCycle === "annual" ? base * 10 : base;
  };

  const handleChooseTierForCheckout = (planId: SubscriptionPlanId) => {
    if (planId === "free") {
      updateSubscription({
        plan: "free",
        status: "canceled",
        canceled_at: new Date().toISOString(),
      });
      setSelectedPlanForCheckout("free");
      setNotice({ text: "Switched vault membership to the Free tier.", type: "info" });
      return;
    }
    setSelectedPlanForCheckout(planId);
    const el = document.getElementById("mandate-studio");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleAuthorizeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setNotice(null);

    if (!isAuthenticated) {
      openAuthModal("signin");
      setFormError("Please sign in first to link KYC & payment authentication to your vault.");
      return;
    }

    const panClean = kycPan.trim().toUpperCase();
    if (kycFullName.trim().length < 3) {
      setFormError("Enter your legal full name matching KYC documents.");
      return;
    }
    if (!PAN_REGEX.test(panClean)) {
      setFormError("Invalid PAN format (e.g. ABCDE1234F).");
      return;
    }
    if (!kycDob) {
      setFormError("Enter your Date of Birth for 18+ KYC check.");
      return;
    }
    if (kycCity.trim().length < 2 || !/^\d{6}$/.test(kycPinCode.trim())) {
      setFormError("Enter city and a valid 6-digit Indian PIN code.");
      return;
    }

    if (method === "upi") {
      if (!UPI_REGEX.test(upiVpa.trim())) {
        setFormError("Enter a valid UPI ID / VPA (e.g. name@oksbi, name@okaxis, name@ybl).");
        return;
      }
    } else {
      if (bankName.trim().length < 2) {
        setFormError("Enter issuing bank name for e-Mandate.");
        return;
      }
      if (!IFSC_REGEX.test(ifscCode.trim().toUpperCase())) {
        setFormError("Enter a valid 11-character IFSC code (e.g. SBIN0001234).");
        return;
      }
      if (!/^\d{9,18}$/.test(accountNumber.replace(/\s+/g, ""))) {
        setFormError("Bank account number must be 9 to 18 digits.");
        return;
      }
    }

    if (hasPasswordProvider) {
      if (!accountPassword) {
        setFormError("Enter your Cineaste password to authenticate this bank / UPI authorization.");
        return;
      }
    } else {
      if (!/^\d{4,6}$/.test(mandatePin.trim()) || !consentAccepted) {
        setFormError("Set a 4–6 digit security mandate PIN and accept mandate consent.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/billing/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "verify_mandate_and_upgrade",
          plan: selectedPlanForCheckout,
          billingCycle,
          method,
          kycFullName: kycFullName.trim(),
          kycPan: panClean,
          kycDob,
          kycCity: kycCity.trim(),
          kycPinCode: kycPinCode.trim(),
          upiVpa: upiVpa.trim(),
          bankName: bankName.trim(),
          ifscCode: ifscCode.trim().toUpperCase(),
          accountNumber: accountNumber.replace(/\s+/g, ""),
          authChallengeType: hasPasswordProvider ? "password" : "pin_ack",
          accountPassword,
          mandatePin: mandatePin.trim(),
          consentAccepted,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || "Payment mandate verification failed.");
        return;
      }

      setMandate(data.mandate);
      const nextTxs = [data.transaction, ...transactions].slice(0, 10);
      setTransactions(nextTxs);
      setAccountPassword("");
      setMandatePin("");
      setAccountNumber("");

      try {
        localStorage.setItem(getBillingMandateStorageKey(uidScope), JSON.stringify(data.mandate));
        localStorage.setItem(getBillingReceiptsStorageKey(uidScope), JSON.stringify(nextTxs));
      } catch {}

      updateSubscription({
        plan: selectedPlanForCheckout,
        status: "active",
        stripe_customer_id: data.mandate.mandate_id,
      });

      setNotice({
        text: data.notice || "KYC & Payment Mandate authorized cleanly.",
        type: "success",
      });
    } catch {
      setFormError("Network error while authorizing mandate.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRevokeMandate = async () => {
    try {
      await fetch("/api/billing/authorize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "revoke_mandate" }),
      });
      const revoked = mandate ? { ...mandate, mandate_status: "revoked" } : null;
      setMandate(revoked);
      if (revoked) {
        localStorage.setItem(getBillingMandateStorageKey(uidScope), JSON.stringify(revoked));
      }
      setNotice({ text: "Payment mandate revoked.", type: "info" });
    } catch {
      setNotice({ text: "Unable to revoke mandate right now.", type: "error" });
    }
  };

  const handleDownloadReceipt = (tx: any) => {
    const blob = new Blob([JSON.stringify({ receipt: tx, kyc: mandate }, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${tx.receipt_no || "cineaste-mandate"}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const planOrder: SubscriptionPlanId[] = ["free", "pro", "premium"];

  return (
    <AppShell>
      <div className="relative w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8 space-y-10 pb-32">
        {/* Ambient Accent Spotlight */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-12 right-1/4 w-[min(85vw,660px)] h-56 rounded-full bg-primary/[0.06] blur-[110px]"
        />

        {/* Editorial Studio Header */}
        <header className="relative z-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-[0.2em] text-primary">
              Membership &amp; Authorized Mandates
            </span>
            <h1 className="font-heading text-3xl sm:text-4xl font-bold tracking-[-0.025em] text-foreground flex items-center gap-3">
              <CreditCard className="w-7 h-7 text-primary shrink-0" />
              <span>Plans, UPI &amp; KYC Studio</span>
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground max-w-2xl">
              Compare Cineaste vault tiers, complete identity KYC verification, and authorize UPI AutoPay or Bank e-Mandates with account re-authentication.
            </p>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/profile"
              className="h-10 px-4 rounded-full bg-secondary/80 hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center gap-2 transition"
            >
              <UserCheck className="w-4 h-4 text-primary" />
              <span>My Profile</span>
            </Link>
            <Link
              href="/settings"
              className="h-10 px-4 rounded-full bg-secondary/80 hover:bg-secondary text-xs font-semibold text-foreground inline-flex items-center gap-2 transition"
            >
              <SettingsIcon className="w-4 h-4 text-primary" />
              <span>Settings</span>
            </Link>
          </div>
        </header>

        {/* Global Alert Banner */}
        {notice && (
          <div
            role="status"
            className={cn(
              "relative z-10 p-4 rounded-2xl text-xs sm:text-sm flex items-start gap-3",
              notice.type === "success"
                ? "bg-primary/15 text-foreground"
                : notice.type === "error"
                  ? "bg-rose-500/15 text-rose-300"
                  : "bg-secondary text-foreground"
            )}
          >
            <Info className="w-4 h-4 mt-0.5 text-primary shrink-0" />
            <div className="flex-1 flex items-center justify-between gap-3">
              <span>{notice.text}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="font-semibold text-primary hover:underline cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Active Plan + Mandate Summary Banner */}
        <section className="relative z-10 rounded-3xl bg-card/85 cinema-surface-soft p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-start sm:items-center gap-4">
            <span className="w-12 h-12 rounded-2xl bg-primary/15 text-primary grid place-items-center shrink-0">
              {currentPlan === "premium" ? (
                <Crown className="w-6 h-6" />
              ) : currentPlan === "pro" ? (
                <Zap className="w-6 h-6" />
              ) : (
                <CreditCard className="w-6 h-6" />
              )}
            </span>
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[11px] uppercase tracking-wider font-mono text-muted-foreground">
                  Current Vault Membership
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-primary/15 text-primary text-[11px] font-semibold uppercase">
                  {user.subscription.status}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-secondary text-muted-foreground text-[10px] font-mono uppercase">
                  {gatewayMode === "live" ? "Live Billing" : "Preview Mode — No Real Charge"}
                </span>
              </div>
              <h2 className="font-heading text-2xl font-bold text-foreground">
                {CINEASTE_PLANS[currentPlan].name} Plan &bull; ₹{CINEASTE_PLANS[currentPlan].price}/mo
              </h2>
              <p className="text-xs text-muted-foreground">
                {mandate?.mandate_status === "authorized"
                  ? `Authorized ${mandate.method === "upi" ? `UPI (${mandate.upi_vpa})` : `Bank (${mandate.bank_name} ••••${mandate.account_last4})`} • KYC PAN ${mandate.kyc_pan_masked}`
                  : "Complete PAN KYC & UPI / Bank authentication below to authorize upgrades."}
              </p>
            </div>
          </div>

          {mandate?.mandate_status === "authorized" && (
            <button
              type="button"
              onClick={handleRevokeMandate}
              className="h-10 px-4 rounded-full bg-rose-500/15 hover:bg-rose-500 hover:text-white text-rose-400 text-xs font-semibold transition cursor-pointer shrink-0 self-start lg:self-auto"
            >
              Revoke Saved Mandate
            </button>
          )}
        </section>

        {/* Billing Cycle Toggle + Luxury 3-Column Tier Grid */}
        <section aria-label="Vault Membership Tiers" className="relative z-10 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-xl font-bold text-foreground">Choose Your Tier</h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Annual plans include 2 months complimentary vault access.
              </p>
            </div>

            <div
              role="group"
              aria-label="Billing Cycle"
              className="inline-flex items-center p-1 rounded-full bg-card cinema-surface-soft self-start sm:self-auto"
            >
              {(["monthly", "annual"] as const).map((cyc) => {
                const active = billingCycle === cyc;
                return (
                  <button
                    key={cyc}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setBillingCycle(cyc)}
                    className={cn(
                      "px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer",
                      active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {cyc === "monthly" ? "Monthly" : "Annual (Save 17%)"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {planOrder.map((planId) => {
              const plan = CINEASTE_PLANS[planId];
              const isCurrent = planId === currentPlan;
              const isSelected = planId === selectedPlanForCheckout;
              const displayPrice = computeAmountInr(planId);

              return (
                <article
                  key={planId}
                  className={cn(
                    "relative rounded-3xl p-6 sm:p-7 flex flex-col justify-between gap-6 transition-all",
                    planId === "pro"
                      ? "bg-card ring-2 ring-primary/45 shadow-xl"
                      : isSelected
                        ? "bg-card ring-2 ring-primary/35 shadow-lg"
                        : "bg-card/75 cinema-surface-soft"
                  )}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-xl font-bold text-foreground">{plan.name}</h3>
                      {isCurrent ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-primary text-primary-foreground text-[10px] font-bold uppercase">
                          Current
                        </span>
                      ) : planId === "pro" ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-primary/15 text-primary text-[10px] font-bold uppercase">
                          Recommended
                        </span>
                      ) : planId === "premium" ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-bold uppercase">
                          Complete Suite
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-muted-foreground min-h-[32px]">{plan.tagline}</p>

                    <div className="flex items-baseline gap-1.5 pt-1">
                      <span className="font-heading text-3xl sm:text-4xl font-bold text-foreground tabular-nums">
                        ₹{displayPrice}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        /{billingCycle === "annual" ? "year" : "month"}
                      </span>
                    </div>

                    <ul className="space-y-2.5 pt-2">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2.5 text-xs text-foreground/90">
                          <span className="w-4 h-4 rounded-full bg-primary/15 text-primary grid place-items-center shrink-0 mt-0.5">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleChooseTierForCheckout(planId)}
                    className={cn(
                      "w-full h-11 rounded-full text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors duration-150 cursor-pointer",
                      isCurrent
                        ? "bg-primary/15 text-primary ring-1 ring-primary/40"
                        : planId === "free"
                          ? "bg-secondary hover:bg-accent text-foreground"
                          : "bg-primary text-primary-foreground hover:brightness-110 shadow-md"
                    )}
                  >
                    {isCurrent ? (
                      <span>Active Membership</span>
                    ) : planId === "free" ? (
                      <span>Switch to Free</span>
                    ) : (
                      <>
                        <span>
                          Authorize {plan.name} — ₹{displayPrice}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* ============================================================= */}
        {/* AUTHENTICATED PAYMENT MANDATE (UPI / BANK) & KYC STUDIO       */}
        {/* ============================================================= */}
        <section
          id="mandate-studio"
          aria-labelledby="mandate-studio-heading"
          className="relative z-10 rounded-3xl bg-card/85 cinema-surface-soft p-6 sm:p-8 space-y-7"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                <ShieldCheck className="w-4 h-4" />
                <span>Authenticated Bank, UPI &amp; KYC Mandate</span>
              </div>
              <h2 id="mandate-studio-heading" className="font-heading text-xl sm:text-2xl font-bold text-foreground">
                Verify KYC &amp; Authorize {CINEASTE_PLANS[selectedPlanForCheckout].name} Mandate
              </h2>
              <p className="text-xs sm:text-sm text-muted-foreground">
                Only masked PAN (AB•••••12F) and masked account digits (••••1234) are retained. Password / PIN authentication is required before activating a mandate.
              </p>
            </div>
            <span className="px-3.5 py-1.5 rounded-full bg-secondary text-xs font-mono text-foreground shrink-0 self-start sm:self-auto">
              Selected: {CINEASTE_PLANS[selectedPlanForCheckout].name} (₹{computeAmountInr(selectedPlanForCheckout)}/{billingCycle === "annual" ? "yr" : "mo"})
            </span>
          </div>

          {!isAuthenticated ? (
            <div className="rounded-2xl bg-elevated/80 p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1.5 max-w-xl">
                <p className="text-base font-bold text-foreground flex items-center gap-2">
                  <Lock className="w-4 h-4 text-primary shrink-0" />
                  <span>Sign in to manage membership &amp; payment authorization</span>
                </p>
                <p className="text-xs sm:text-sm text-muted-foreground leading-relaxed">
                  You&apos;re browsing in Local Guest Mode. Sign in or create a free Cineaste account before linking identity details or previewing a paid plan. No real bank charge is made in preview mode.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openAuthModal("signin")}
                className="h-11 px-6 rounded-full bg-primary text-primary-foreground text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:brightness-110 transition cursor-pointer shrink-0"
              >
                <UserCheck className="w-4 h-4" />
                <span>Sign In to Continue</span>
              </button>
            </div>
          ) : (
          <form onSubmit={handleAuthorizeSubmit} className="space-y-7">
            {/* Step 1: Identity KYC Verification */}
            <fieldset className="space-y-4">
              <legend className="text-xs font-bold uppercase tracking-[0.16em] text-primary flex items-center gap-2 pb-1">
                <FileCheck2 className="w-4 h-4" />
                <span>1. KYC Identity Details (RBI / e-Mandate Compliance)</span>
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="kyc-full-name" className="text-xs font-medium text-muted-foreground block">
                    Legal Full Name <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="kyc-full-name"
                    name="kyc_full_name"
                    type="text"
                    required
                    autoComplete="name"
                    value={kycFullName}
                    onChange={(e) => setKycFullName(e.target.value)}
                    placeholder="Full name as on PAN card"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="kyc-pan" className="text-xs font-medium text-muted-foreground block">
                    PAN Number <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="kyc-pan"
                    name="kyc_pan"
                    type="text"
                    required
                    maxLength={10}
                    autoCapitalize="characters"
                    spellCheck={false}
                    value={kycPan}
                    onChange={(e) => setKycPan(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                    placeholder="ABCDE1234F"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="kyc-dob" className="text-xs font-medium text-muted-foreground block">
                    Date of Birth (18+) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="kyc-dob"
                    name="kyc_dob"
                    type="date"
                    required
                    value={kycDob}
                    onChange={(e) => setKycDob(e.target.value)}
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="kyc-city" className="text-xs font-medium text-muted-foreground block">
                    City / State <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="kyc-city"
                    name="kyc_city"
                    type="text"
                    required
                    value={kycCity}
                    onChange={(e) => setKycCity(e.target.value)}
                    placeholder="e.g. Chennai, Tamil Nadu"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>

                <div className="space-y-1.5 sm:col-span-2">
                  <label htmlFor="kyc-pin" className="text-xs font-medium text-muted-foreground block">
                    Postal PIN Code <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="kyc-pin"
                    name="kyc_pin_code"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={kycPinCode}
                    onChange={(e) => setKycPinCode(e.target.value.replace(/\D/g, ""))}
                    placeholder="6-digit PIN (e.g. 600001)"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              </div>
            </fieldset>

            {/* Step 2: UPI ID or Bank Account e-Mandate */}
            <fieldset className="space-y-4">
              <legend className="text-xs font-bold uppercase tracking-[0.16em] text-primary pb-1">
                2. Select Payment Rail (UPI ID / Bank e-Mandate)
              </legend>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={cn(
                    "p-4 rounded-2xl flex items-center gap-3 cursor-pointer transition",
                    method === "upi" ? "bg-secondary ring-2 ring-primary/50" : "bg-elevated/70 hover:bg-secondary/60"
                  )}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    value="upi"
                    checked={method === "upi"}
                    onChange={() => setMethod("upi")}
                    className="accent-primary w-4 h-4"
                  />
                  <Smartphone className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <span className="text-sm font-semibold text-foreground block">UPI ID / VPA AutoPay</span>
                    <span className="text-xs text-muted-foreground">Instant NPCI UPI handle (@oksbi, @okicici, @ybl)</span>
                  </div>
                </label>

                <label
                  className={cn(
                    "p-4 rounded-2xl flex items-center gap-3 cursor-pointer transition",
                    method === "bank_mandate" ? "bg-secondary ring-2 ring-primary/50" : "bg-elevated/70 hover:bg-secondary/60"
                  )}
                >
                  <input
                    type="radio"
                    name="payment_method"
                    value="bank_mandate"
                    checked={method === "bank_mandate"}
                    onChange={() => setMethod("bank_mandate")}
                    className="accent-primary w-4 h-4"
                  />
                  <Landmark className="w-5 h-5 text-primary shrink-0" />
                  <div>
                    <span className="text-sm font-semibold text-foreground block">Bank Account e-Mandate</span>
                    <span className="text-xs text-muted-foreground">IFSC &amp; Account number NACH debit authorization</span>
                  </div>
                </label>
              </div>

              {method === "upi" ? (
                <div className="space-y-2.5 max-w-xl">
                  <label htmlFor="billing-upi-vpa" className="text-xs font-medium text-muted-foreground block">
                    Enter UPI ID (VPA) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="billing-upi-vpa"
                    name="upi_vpa"
                    type="text"
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                    required
                    value={upiVpa}
                    onChange={(e) => setUpiVpa(e.target.value.trim().toLowerCase())}
                    placeholder="yourname@oksbi"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    {["@oksbi", "@okicici", "@okhdfcbank", "@ybl", "@paytm"].map((suffix) => (
                      <button
                        key={suffix}
                        type="button"
                        onClick={() => {
                          const base = (upiVpa.split("@")[0] || handleFallback(user.handle)).replace(/[^a-z0-9._-]/gi, "");
                          setUpiVpa(`${base}${suffix}`);
                        }}
                        className="px-2.5 py-1 rounded-full bg-elevated hover:bg-secondary text-muted-foreground hover:text-primary font-mono cursor-pointer transition"
                      >
                        {suffix}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="space-y-1.5">
                    <label htmlFor="billing-bank-name" className="text-xs font-medium text-muted-foreground block">
                      Bank Name <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="billing-bank-name"
                      name="bank_name"
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="e.g. HDFC Bank / SBI"
                      className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="billing-ifsc" className="text-xs font-medium text-muted-foreground block">
                      IFSC Code <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="billing-ifsc"
                      name="ifsc_code"
                      type="text"
                      maxLength={11}
                      required
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))}
                      placeholder="SBIN0001234"
                      className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label htmlFor="billing-acct" className="text-xs font-medium text-muted-foreground block">
                      Account Number <span aria-hidden="true">*</span>
                    </label>
                    <input
                      id="billing-acct"
                      name="account_number"
                      type="text"
                      inputMode="numeric"
                      required
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ""))}
                      placeholder="9–18 digits (masked on save)"
                      className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                    />
                  </div>
                </div>
              )}
            </fieldset>

            {/* Step 3: Account Re-Authentication & Authorization */}
            <fieldset className="space-y-4">
              <legend className="text-xs font-bold uppercase tracking-[0.16em] text-primary flex items-center gap-2 pb-1">
                <Lock className="w-4 h-4" />
                <span>3. Authenticate Account to Authorize Mandate</span>
              </legend>

              {hasPasswordProvider ? (
                <div className="max-w-md space-y-1.5">
                  <label htmlFor="billing-auth-pw" className="text-xs font-medium text-muted-foreground block">
                    Confirm Cineaste Password <span aria-hidden="true">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="billing-auth-pw"
                      name="account_password"
                      type={showAuthSecret ? "text" : "password"}
                      autoComplete="current-password"
                      required
                      value={accountPassword}
                      onChange={(e) => setAccountPassword(e.target.value)}
                      placeholder="Enter account password"
                      className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 pr-16 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                    />
                    <button
                      type="button"
                      aria-pressed={showAuthSecret}
                      onClick={() => setShowAuthSecret((p) => !p)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-muted-foreground hover:text-foreground px-2 py-1 cursor-pointer"
                    >
                      {showAuthSecret ? "Hide" : "Show"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="max-w-md space-y-1.5">
                  <label htmlFor="billing-auth-pin" className="text-xs font-medium text-muted-foreground block">
                    Security Mandate PIN (4–6 digits for Google Sign-In accounts) <span aria-hidden="true">*</span>
                  </label>
                  <input
                    id="billing-auth-pin"
                    name="mandate_pin"
                    type={showAuthSecret ? "text" : "password"}
                    inputMode="numeric"
                    maxLength={6}
                    required
                    value={mandatePin}
                    onChange={(e) => setMandatePin(e.target.value.replace(/\D/g, ""))}
                    placeholder="Enter 4–6 digit PIN"
                    className="w-full h-11 rounded-2xl bg-elevated border-0 px-3.5 text-sm font-mono text-foreground outline-none focus:ring-2 focus:ring-primary/40"
                  />
                </div>
              )}

              <label className="flex items-start gap-2.5 text-xs text-muted-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  required
                  className="mt-0.5 accent-primary w-4 h-4 rounded shrink-0"
                />
                <span>
                  I verify my KYC identity details above and authorize Cineaste to save a masked {method === "upi" ? "UPI ID" : "Bank e-Mandate"} authorization for{" "}
                  <strong className="text-foreground">
                    {CINEASTE_PLANS[selectedPlanForCheckout].name} (₹{computeAmountInr(selectedPlanForCheckout)})
                  </strong>
                  . {gatewayMode === "sandbox" && "(Preview mode — no live charge or bank debit will occur.)"}
                </span>
              </label>
            </fieldset>

            {formError && (
              <div role="alert" className="p-3.5 rounded-2xl bg-rose-500/15 text-rose-300 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <button
                type="submit"
                disabled={isSubmitting}
                className="h-11 px-7 rounded-full bg-primary text-primary-foreground font-semibold text-xs sm:text-sm inline-flex items-center gap-2 hover:brightness-110 transition shadow-lg cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>
                  {isSubmitting
                    ? "Verifying KYC & Authorizing..."
                    : `Authenticate & Authorize ₹${computeAmountInr(selectedPlanForCheckout)}`}
                </span>
              </button>
              <span className="text-[11px] text-muted-foreground font-mono">
                Masked storage &bull; Instant revocation anytime
              </span>
            </div>
          </form>
          )}
        </section>

        {/* Authorization History & Downloadable Receipts */}
        {transactions.length > 0 && (
          <section aria-label="Authorization History" className="relative z-10 rounded-3xl bg-card/85 cinema-surface-soft p-6 sm:p-8 space-y-4">
            <h3 className="font-heading text-lg font-bold text-foreground flex items-center gap-2">
              <Receipt className="w-5 h-5 text-primary" />
              <span>Authorized Mandates &amp; Receipts</span>
            </h3>
            <div className="space-y-2.5">
              {transactions.map((tx) => (
                <div
                  key={tx.receipt_no}
                  className="p-4 rounded-2xl bg-elevated/70 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-foreground">
                      {tx.receipt_no} &bull; {tx.plan?.toUpperCase()} ({tx.billing_cycle}) — ₹{tx.amount_inr}
                    </p>
                    <p className="text-muted-foreground font-mono">
                      {tx.payment_handle} &bull; {tx.status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadReceipt(tx)}
                    className="h-9 px-3.5 rounded-full bg-secondary hover:bg-accent text-foreground font-semibold inline-flex items-center gap-1.5 cursor-pointer self-start sm:self-auto"
                  >
                    <Download className="w-3.5 h-3.5 text-primary" />
                    <span>Receipt JSON</span>
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}

function handleFallback(handle?: string): string {
  return (handle || "cinephile").toLowerCase().replace(/[^a-z0-9]/g, "") || "cinephile";
}
