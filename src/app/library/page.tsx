import * as React from "react";
import { CimaApp } from "@/components/cima/cima-app";

export const dynamic = "force-dynamic";

function CimaRouteFallback() {
  return (
    <div className="min-h-[100dvh] w-full bg-[#08080A] flex items-center justify-center text-[#A1A1AA] text-[13px] cima-body">
      Loading CIMA…
    </div>
  );
}

export default function LibraryPage() {
  return (
    <React.Suspense fallback={<CimaRouteFallback />}>
      <CimaApp initialTab="library" initialLibrarySection="watchlist" />
    </React.Suspense>
  );
}
