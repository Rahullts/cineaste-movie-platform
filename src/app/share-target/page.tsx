import * as React from "react";
import type { Metadata } from "next";
import { Loader2 } from "lucide-react";
import { ShareTargetClient } from "@/components/share/share-target-client";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Received by CIMA — Share to Watchlist",
  robots: { index: false, follow: false },
};

export default function ShareTargetPage() {
  return (
    <React.Suspense
      fallback={
        <div className="min-h-[100dvh] w-full bg-[#08080A] flex flex-col items-center justify-center gap-3 text-center px-6 cima-body text-[#F5F5F7]">
          <Loader2 className="w-6 h-6 text-[#E0A958] animate-spin" />
          <p className="text-[13px] font-medium text-[#A1A1AA]">
            Receiving shared content…
          </p>
        </div>
      }
    >
      <ShareTargetClient />
    </React.Suspense>
  );
}
