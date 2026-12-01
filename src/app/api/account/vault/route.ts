import { NextRequest, NextResponse } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";

export async function POST(req: NextRequest) {
  try {
    const supabase = await createClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Supabase authentication is not configured in this environment." },
        { status: 503 }
      );
    }

    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();

    if (authErr || !user) {
      return NextResponse.json(
        { error: "Authentication session expired or missing." },
        { status: 401 }
      );
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;
    const confirmation = typeof body?.confirmation === "string" ? body.confirmation.trim().toUpperCase() : "";

    if (action !== "reset_vault" && action !== "delete_account") {
      return NextResponse.json({ error: "Invalid vault action." }, { status: 400 });
    }

    if (action === "reset_vault" && confirmation !== "RESET") {
      return NextResponse.json(
        { error: 'Please type "RESET" to confirm purging your vault data.' },
        { status: 400 }
      );
    }

    if (action === "delete_account" && confirmation !== "DELETE") {
      return NextResponse.json(
        { error: 'Please type "DELETE" to confirm account vault deletion.' },
        { status: 400 }
      );
    }

    const dbClient = createAdminClient() || supabase;
    const isMissingSchemaEntityError = (err: { code?: string; message?: string } | null | undefined) => {
      if (!err) return false;
      if (["42P01", "PGRST205", "42703", "PGRST204"].includes(String(err.code || ""))) return true;
      const msg = String(err.message || "").toLowerCase();
      return msg.includes("schema cache") || msg.includes("does not exist");
    };
    const clearedTables: string[] = [];
    const errors: string[] = [];

    // Delete user-owned vault rows safely (RLS restricts user_id = auth.uid())
    for (const table of ["user_movies", "collections", "movie_activities", "discovery_captures"] as const) {
      const { error } = await (dbClient.from(table) as any).delete().eq("user_id", user.id);
      if (error) {
        // Skip only if optional migration table isn't deployed yet; fail on genuine RLS/query errors
        if (!isMissingSchemaEntityError(error)) {
          errors.push(`${table}: ${error.message}`);
        }
      } else {
        clearedTables.push(table);
      }
    }

    if (errors.length > 0) {
      return NextResponse.json(
        { error: `Failed to clear all vault tables: ${errors.join("; ")}` },
        { status: 500 }
      );
    }

    if (action === "reset_vault") {
      const { error: resetPrefErr } = await (dbClient.from("user_preferences") as any)
        .update({
          onboarding_completed: false,
          preferred_languages: [],
          updated_at: new Date().toISOString(),
        })
        .eq("user_id", user.id);
      if (resetPrefErr && !isMissingSchemaEntityError(resetPrefErr)) {
        return NextResponse.json(
          { error: `Cleared vault tables, but could not reset preferences: ${resetPrefErr.message}` },
          { status: 500 }
        );
      }

      return NextResponse.json({
        ok: true,
        action,
        clearedTables,
      });
    }

    // delete_account: also remove preferences & profile rows, then auth user if admin key is present
    await (dbClient.from("user_preferences") as any).delete().eq("user_id", user.id);
    await (dbClient.from("profiles") as any).delete().eq("id", user.id);

    let authDeleted = false;
    const adminClient = createAdminClient();
    if (adminClient) {
      const { error: delAuthErr } = await adminClient.auth.admin.deleteUser(user.id);
      if (!delAuthErr) {
        authDeleted = true;
      }
    }

    await supabase.auth.signOut().catch(() => {});

    return NextResponse.json({
      ok: true,
      action,
      clearedTables: [...clearedTables, "user_preferences", "profiles"],
      authDeleted,
      note: authDeleted
        ? "Account and vault records permanently removed."
        : "Vault data & profile removed and session signed out. Removing the underlying Auth record requires SUPABASE_SERVICE_ROLE_KEY on the server.",
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Unexpected vault operation error." },
      { status: 500 }
    );
  }
}
