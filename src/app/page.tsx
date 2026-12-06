import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getLandingCatalog } from "@/lib/landing-catalog";
import { LandingPage } from "@/components/landing/landing-page";

export const dynamic = "force-dynamic";

export default async function RootPage() {
  try {
    const supabase = await createClient();
    if (supabase) {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (user) {
        redirect("/dashboard");
      }
    }
  } catch (err: any) {
    // Allow Next.js redirect() throw to propagate cleanly; only swallow unexpected Supabase checks
    if (err?.digest && String(err.digest).startsWith("NEXT_REDIRECT")) {
      throw err;
    }
  }

  const initialCatalog = await getLandingCatalog();
  return <LandingPage initialCatalog={initialCatalog} />;
}
