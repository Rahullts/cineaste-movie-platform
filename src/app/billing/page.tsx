"use client";

import * as React from "react";
import Link from "next/link";
import {
  Check,
  CreditCard,
  Crown,
  Info,
  Settings as SettingsIcon,
  Smartphone,
  UserCheck,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/layout/app-shell";
import { useUser, CINEASTE_PLANS } from "@/lib/user-context";
import { cn } from "@/lib/utils";
import type { SubscriptionPlanId } from "@/types";

const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;

export default function BillingPage() {
  const { user, isAuthenticated, updateSubscription, openAuthModal } = useUser();
  const currentPlan = user.subscription.plan || "free";

  const [billingCycle, setBillingCycle] = React.useState<"monthly" | "annual">("monthly");
  const [selectedPlan, setSelectedPlan] = React.useState<SubscriptionPlanId>(
    currentPlan === "free" ? "pro" : currentPlan
  );
  const [paymentMethod, setPaymentMethod] = React.useState<"upi" | "card">("upi");
  const [upiId, setUpiId] = React.useState("");
  const [cardNumber, setCardNumber] = React.useState("");
  const [cardExpiry, setCardExpiry] = React.useState("");
  const [cardCvv, setCardCvv] = React.useState("");
  const [notice, setNotice] = React.useState<{ text: string; type: "success" | "error" } | null>(null);

  const planOrder: SubscriptionPlanId[] = ["free", "pro", "premium"];

  const computeAmountInr = (planId: SubscriptionPlanId) => {
    const base = CINEASTE_PLANS[planId].price;
    if (base === 0) return 0;
    return billingCycle === "annual" ? Math.round(base * 10) : base;
  };

  const handleCheckoutSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);

    if (selectedPlan === "free") {
      updateSubscription({ plan: "free", status: "active" });
      setNotice({ text: "Switched to the Free plan.", type: "success" });
      return;
    }

    if (!isAuthenticated) {
      openAuthModal();
      setNotice({ text: "Please sign in first to update your membership.", type: "error" });
      return;
    }

    if (paymentMethod === "upi") {
      if (!UPI_REGEX.test(upiId.trim())) {
        setNotice({ text: "Enter a valid UPI ID (for example: name@upi).", type: "error" });
        return;
      }
    } else {
      const digits = cardNumber.replace(/\D/g, "");
      if (digits.length < 12 || !cardExpiry.trim() || cardCvv.trim().length < 3) {
        setNotice({ text: "Enter valid card number, expiry date, and CVV.", type: "error" });
        return;
      }
    }

    // Honest preview checkout — never claims a real bank charge occurred
    updateSubscription({ plan: selectedPlan, status: "active" });
    setUpiId("");
    setCardNumber("");
    setCardExpiry("");
    setCardCvv("");
    setNotice({
      text: `${CINEASTE_PLANS[selectedPlan].name} plan selected in preview mode. No real charge was made.`,
      type: "success",
    });
  };

  const checkoutAmount = computeAmountInr(selectedPlan);

  return (
    <AppShell>
      <div className="w-full max-w-5xl mx-auto py-4 sm:py-8 space-y-10 pb-24">
        {/* Clean Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-border pb-6">
          <div className="space-y-1">
            <h1 className="font-heading text-2xl sm:text-3xl font-bold tracking-[-0.025em] text-foreground">
              Plans &amp; Billing
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground">
              Choose a Cineaste plan and manage your payment method.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/profile"
              className="h-9 px-3.5 rounded-md border border-border hover:border-foreground/40 text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Profile</span>
            </Link>
            <Link
              href="/settings"
              className="h-9 px-3.5 rounded-md border border-border hover:border-foreground/40 text-xs font-medium text-foreground inline-flex items-center gap-1.5 transition-colors"
            >
              <SettingsIcon className="w-3.5 h-3.5 text-muted-foreground" />
              <span>Settings</span>
            </Link>
          </div>
        </header>

        {/* Active Membership Strip */}
        <section className="rounded-lg bg-card border border-border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="w-10 h-10 rounded-md bg-elevated text-primary grid place-items-center shrink-0">
              {currentPlan === "premium" ? (
                <Crown className="w-5 h-5" />
              ) : currentPlan === "pro" ? (
                <Zap className="w-5 h-5" />
              ) : (
                <CreditCard className="w-5 h-5" />
              )}
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm sm:text-base font-bold text-foreground">
                  {CINEASTE_PLANS[currentPlan].name} Plan
                </span>
                <span className="text-[11px] font-mono text-primary uppercase">
                  Active
                </span>
              </div>
              <p className="text-xs text-muted-foreground tabular-nums">
                ₹{CINEASTE_PLANS[currentPlan].price}/month &bull; Preview mode (no real charges)
              </p>
            </div>
          </div>
        </section>

        {notice && (
          <div
            role="status"
            className={cn(
              "p-3.5 rounded-md border text-xs sm:text-sm flex items-start gap-2.5",
              notice.type === "success"
                ? "bg-card border-primary/40 text-foreground"
                : "bg-rose-500/10 border-rose-500/30 text-rose-400"
            )}
          >
            <Info className="w-4 h-4 mt-0.5 shrink-0 text-primary" />
            <span className="flex-1">{notice.text}</span>
          </div>
        )}

        {/* Plan Comparison */}
        <section aria-label="Plans" className="space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <h2 className="font-heading text-lg font-bold text-foreground">Choose a Plan</h2>
            <div
              role="group"
              aria-label="Billing Cycle"
              className="inline-flex items-center p-0.5 rounded-md bg-card border border-border self-start sm:self-auto"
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
                      "px-3.5 py-1.5 rounded text-xs font-semibold transition-colors cursor-pointer",
                      active ? "bg-elevated text-foreground" : "text-muted-foreground hover:text-foreground"
                    )}
                  >
                    {cyc === "monthly" ? "Monthly" : "Annual (-17%)"}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {planOrder.map((planId) => {
              const plan = CINEASTE_PLANS[planId];
              const isCurrent = planId === currentPlan;
              const isSelected = planId === selectedPlan;
              const price = computeAmountInr(planId);

              return (
                <article
                  key={planId}
                  onClick={() => setSelectedPlan(planId)}
                  className={cn(
                    "rounded-lg bg-card border p-5 flex flex-col justify-between gap-6 cursor-pointer transition-colors",
                    isSelected ? "border-primary" : "border-border hover:border-foreground/30"
                  )}
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-heading text-lg font-bold text-foreground">{plan.name}</h3>
                      {isCurrent && (
                        <span className="font-mono text-[10px] uppercase text-primary font-semibold">
                          Current
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground min-h-[32px]">{plan.tagline}</p>
                    <div className="flex items-baseline gap-1">
                      <span className="font-heading text-3xl font-bold text-foreground tabular-nums">
                        ₹{price}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        /{billingCycle === "annual" ? "year" : "month"}
                      </span>
                    </div>
                    <ul className="space-y-2 pt-2 border-t border-border">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-xs text-foreground/90">
                          <Check className="w-3.5 h-3.5 text-primary shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedPlan(planId);
                    }}
                    className={cn(
                      "w-full h-9 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                      isSelected
                        ? "bg-primary text-primary-foreground"
                        : "bg-elevated hover:bg-accent text-foreground"
                    )}
                  >
                    {isCurrent ? "Current Plan" : isSelected ? "Selected" : `Select ${plan.name}`}
                  </button>
                </article>
              );
            })}
          </div>
        </section>

        {/* Simple Payment Form (No KYC / PAN / DOB / Re-auth Bloat) */}
        <section id="payment" className="rounded-lg bg-card border border-border p-5 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
            <div>
              <h2 className="font-heading text-lg font-bold text-foreground">Payment</h2>
              <p className="text-xs text-muted-foreground">
                {selectedPlan === "free"
                  ? "No payment required for the Free plan."
                  : `${CINEASTE_PLANS[selectedPlan].name} • ₹${checkoutAmount}/${billingCycle === "annual" ? "year" : "month"}`}
              </p>
            </div>
            <span className="text-[11px] font-mono text-muted-foreground uppercase">
              Preview Mode — No Charge
            </span>
          </div>

          <form onSubmit={handleCheckoutSubmit} className="space-y-5 max-w-lg">
            {selectedPlan !== "free" && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={paymentMethod === "upi"}
                    onClick={() => setPaymentMethod("upi")}
                    className={cn(
                      "h-10 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors",
                      paymentMethod === "upi"
                        ? "border-primary bg-elevated text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <Smartphone className="w-4 h-4" />
                    <span>UPI</span>
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === "card"}
                    onClick={() => setPaymentMethod("card")}
                    className={cn(
                      "h-10 rounded-md border text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors",
                      paymentMethod === "card"
                        ? "border-primary bg-elevated text-foreground"
                        : "border-border text-muted-foreground hover:text-foreground"
                    )}
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>Card</span>
                  </button>
                </div>

                {paymentMethod === "upi" ? (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-foreground">UPI ID</span>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@upi"
                      autoComplete="off"
                      className="w-full h-10 px-3 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                    />
                  </label>
                ) : (
                  <div className="space-y-3">
                    <label className="block space-y-1.5">
                      <span className="text-xs font-medium text-foreground">Card Number</span>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={cardNumber}
                        onChange={(e) => setCardNumber(e.target.value)}
                        placeholder="0000 0000 0000 0000"
                        autoComplete="off"
                        className="w-full h-10 px-3 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-foreground">Expiry</span>
                        <input
                          type="text"
                          value={cardExpiry}
                          onChange={(e) => setCardExpiry(e.target.value)}
                          placeholder="MM/YY"
                          autoComplete="off"
                          className="w-full h-10 px-3 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                        />
                      </label>
                      <label className="block space-y-1.5">
                        <span className="text-xs font-medium text-foreground">CVV</span>
                        <input
                          type="password"
                          inputMode="numeric"
                          maxLength={4}
                          value={cardCvv}
                          onChange={(e) => setCardCvv(e.target.value)}
                          placeholder="•••"
                          autoComplete="off"
                          className="w-full h-10 px-3 rounded-md bg-background border border-border text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-primary"
                        />
                      </label>
                    </div>
                  </div>
                )}
              </>
            )}

            <button
              type="submit"
              className="h-10 px-5 rounded-md bg-primary text-primary-foreground text-xs sm:text-sm font-semibold hover:brightness-105 transition cursor-pointer"
            >
              {selectedPlan === "free"
                ? "Switch to Free"
                : `Continue — ₹${checkoutAmount}/${billingCycle === "annual" ? "yr" : "mo"}`}
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
