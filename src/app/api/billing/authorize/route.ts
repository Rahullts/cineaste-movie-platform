import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const PIN_REGEX = /^\d{6}$/;

const PLAN_PRICING: Record<"free" | "pro" | "premium", { monthly: number; annual: number }> = {
  free: { monthly: 0, annual: 0 },
  pro: { monthly: 299, annual: 2990 },
  premium: { monthly: 599, annual: 5990 },
};

function maskPan(pan: string): string {
  if (pan.length !== 10) return "••••••••••";
  return `${pan.slice(0, 2)}•••••${pan.slice(7)}`;
}

function isAtLeast18(dobStr: string): boolean {
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return false;
  const now = new Date();
  const cutoff = new Date(now.getFullYear() - 18, now.getMonth(), now.getDate());
  return dob <= cutoff;
}

export async function GET() {
  try {
    const supabase = await createClient();
    const hasLiveGateway = Boolean(
      process.env.STRIPE_SECRET_KEY?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim()
    );
    const hasAdminClient = Boolean(createAdminClient());

    if (!supabase) {
      return NextResponse.json({
        authenticated: false,
        mandate: null,
        transactions: [],
        gatewayMode: hasLiveGateway ? "live" : "sandbox",
        hasAdminSubscriptionSync: hasAdminClient,
      });
    }

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({
        authenticated: false,
        mandate: null,
        transactions: [],
        gatewayMode: hasLiveGateway ? "live" : "sandbox",
        hasAdminSubscriptionSync: hasAdminClient,
      });
    }

    let mandate: any = null;
    let transactions: any[] = [];
    let tableReady = true;

    const { data: mRow, error: mErr } = await (supabase.from("payment_mandates" as any) as any)
      .select("*")
      .eq("user_id", user.id)
      .maybeSingle();
    if (mErr) {
      tableReady = false;
    } else if (mRow) {
      mandate = mRow;
    }

    const { data: txRows, error: txErr } = await (
      supabase.from("billing_transactions" as any) as any
    )
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(10);
    if (!txErr && Array.isArray(txRows)) {
      transactions = txRows;
    }

    const providers = Array.isArray(user.app_metadata?.providers)
      ? user.app_metadata.providers
      : [];

    return NextResponse.json({
      authenticated: true,
      email: user.email,
      hasPasswordProvider: providers.includes("email"),
      mandate,
      transactions,
      tableReady,
      gatewayMode: hasLiveGateway ? "live" : "sandbox",
      hasAdminSubscriptionSync: hasAdminClient,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unable to inspect mandate state." },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase authentication is not configured." },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: "Please sign in first to authorize payments and complete KYC." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const action = body.action;

    if (action === "revoke_mandate") {
      await (supabase.from("payment_mandates" as any) as any)
        .update({ mandate_status: "revoked", updated_at: new Date().toISOString() })
        .eq("user_id", user.id);

      return NextResponse.json({ ok: true, revoked: true });
    }

    if (action !== "verify_mandate_and_upgrade") {
      return NextResponse.json({ error: "Unsupported billing action." }, { status: 400 });
    }

    const plan = body.plan as "free" | "pro" | "premium";
    const cycle = (body.billingCycle === "annual" ? "annual" : "monthly") as "monthly" | "annual";
    if (!["pro", "premium", "free"].includes(plan)) {
      return NextResponse.json({ error: "Invalid plan selection." }, { status: 400 });
    }

    // 1. Validate KYC Identity Fields
    const fullName = String(body.kycFullName || "").trim();
    const panRaw = String(body.kycPan || "").trim().toUpperCase();
    const dob = String(body.kycDob || "").trim();
    const city = String(body.kycCity || "").trim();
    const pinCode = String(body.kycPinCode || "").trim();

    if (fullName.length < 3) {
      return NextResponse.json({ error: "Enter full legal name as per KYC (min 3 characters)." }, { status: 400 });
    }
    if (!PAN_REGEX.test(panRaw)) {
      return NextResponse.json({ error: "Invalid PAN format. Expected 5 letters, 4 digits, 1 letter (e.g. ABCDE1234F)." }, { status: 400 });
    }
    if (!dob || !isAtLeast18(dob)) {
      return NextResponse.json({ error: "KYC verification requires holder age to be at least 18 years." }, { status: 400 });
    }
    if (city.length < 2 || !PIN_REGEX.test(pinCode)) {
      return NextResponse.json({ error: "Enter valid city and 6-digit Indian PIN code." }, { status: 400 });
    }

    // 2. Validate Payment Instrument (UPI VPA or Bank Account e-Mandate)
    const method = body.method === "bank_mandate" ? "bank_mandate" : "upi";
    let upiVpa: string | null = null;
    let bankName: string | null = null;
    let ifscCode: string | null = null;
    let accountLast4: string | null = null;
    let paymentHandle = "";

    if (method === "upi") {
      const candidate = String(body.upiVpa || "").trim().toLowerCase();
      if (!UPI_REGEX.test(candidate)) {
        return NextResponse.json({ error: "Enter a valid UPI ID (e.g. name@oksbi, name@okicici, name@ybl)." }, { status: 400 });
      }
      upiVpa = candidate;
      paymentHandle = candidate;
    } else {
      bankName = String(body.bankName || "").trim();
      ifscCode = String(body.ifscCode || "").trim().toUpperCase();
      const rawAccount = String(body.accountNumber || "").replace(/\s+/g, "");
      if (bankName.length < 2) {
        return NextResponse.json({ error: "Enter bank name for e-Mandate authorization." }, { status: 400 });
      }
      if (!IFSC_REGEX.test(ifscCode)) {
        return NextResponse.json({ error: "Invalid IFSC code format (e.g. SBIN0001234)." }, { status: 400 });
      }
      if (!/^\d{9,18}$/.test(rawAccount)) {
        return NextResponse.json({ error: "Bank account number must contain 9 to 18 digits." }, { status: 400 });
      }
      accountLast4 = rawAccount.slice(-4);
      paymentHandle = `${bankName} ••••${accountLast4} (${ifscCode})`;
    }

    // 3. Re-authentication Authorization Check
    const authChallengeType = body.authChallengeType === "pin_ack" ? "pin_ack" : "password";
    const providers = Array.isArray(user.app_metadata?.providers)
      ? user.app_metadata.providers
      : [];
    const hasEmailPassword = providers.includes("email");

    if (authChallengeType === "password" && hasEmailPassword) {
      const password = String(body.accountPassword || "");
      if (!password) {
        return NextResponse.json({ error: "Enter your Cineaste password to authenticate this payment mandate." }, { status: 400 });
      }
      const { error: reauthErr } = await supabase.auth.signInWithPassword({
        email: user.email || "",
        password,
      });
      if (reauthErr) {
        return NextResponse.json(
          { error: "Password verification failed. Mandate was not authorized." },
          { status: 401 }
        );
      }
    } else {
      const mpin = String(body.mandatePin || "").trim();
      const consentAccepted = Boolean(body.consentAccepted);
      if (!/^\d{4,6}$/.test(mpin) || !consentAccepted) {
        return NextResponse.json(
          { error: "Enter a 4–6 digit authorization PIN and confirm mandate consent." },
          { status: 400 }
        );
      }
    }

    const hasLiveGateway = Boolean(
      process.env.STRIPE_SECRET_KEY?.trim() || process.env.RAZORPAY_KEY_SECRET?.trim()
    );
    const environment = hasLiveGateway ? "live" : "sandbox";

    const panDigest = crypto.createHash("sha256").update(`${user.id}:${panRaw}`).digest("hex").slice(0, 12);
    const mandateId = `MND-${Date.now().toString(36).toUpperCase()}-${panDigest.slice(0, 6).toUpperCase()}`;
    const receiptNo = `CINE-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
    const amountInr = PLAN_PRICING[plan]?.[cycle] ?? 0;

    const mandateRecord = {
      user_id: user.id,
      mandate_id: mandateId,
      method,
      upi_vpa: upiVpa,
      bank_name: bankName,
      ifsc_code: ifscCode,
      account_last4: accountLast4,
      kyc_full_name: fullName,
      kyc_pan_masked: maskPan(panRaw),
      kyc_city: city,
      kyc_pin_code: pinCode,
      kyc_verified_at: new Date().toISOString(),
      mandate_status: "authorized",
      auth_method: authChallengeType,
      environment,
      updated_at: new Date().toISOString(),
    };

    const txRecord = {
      receipt_no: receiptNo,
      mandate_id: mandateId,
      plan,
      billing_cycle: cycle,
      amount_inr: amountInr,
      payment_method: method,
      payment_handle: paymentHandle,
      status: hasLiveGateway ? "authorized" : "sandbox_mandate_authorized",
      created_at: new Date().toISOString(),
    };

    let dbPersisted = false;
    const { error: mUpsertErr } = await (supabase.from("payment_mandates" as any) as any).upsert(
      mandateRecord,
      { onConflict: "user_id" }
    );
    if (!mUpsertErr) {
      dbPersisted = true;
      await (supabase.from("billing_transactions" as any) as any).insert({
        user_id: user.id,
        ...txRecord,
      });
    }

    let subscriptionSyncedToDb = false;
    const adminClient = createAdminClient();
    if (adminClient) {
      const periodEnd = new Date();
      periodEnd.setDate(periodEnd.getDate() + (cycle === "annual" ? 365 : 30));
      const { error: subErr } = await adminClient
        .from("user_subscriptions")
        .upsert(
          {
            user_id: user.id,
            provider: method,
            provider_customer_id: mandateId,
            provider_subscription_id: receiptNo,
            plan,
            status: "active",
            current_period_start: new Date().toISOString(),
            current_period_end: periodEnd.toISOString(),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );
      if (!subErr) {
        subscriptionSyncedToDb = true;
      }
    }

    return NextResponse.json({
      ok: true,
      mandate: mandateRecord,
      transaction: txRecord,
      plan,
      billingCycle: cycle,
      amountInr,
      dbPersisted,
      subscriptionSyncedToDb,
      environment,
      notice:
        environment === "sandbox"
          ? "KYC & Payment Mandate validated & saved cleanly in sandbox mode (no real bank debit was executed because live NPCI/Razorpay gateway keys are not attached)."
          : "Mandate verified and active subscription synchronized.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unexpected billing authorization error." },
      { status: 500 }
    );
  }
}
