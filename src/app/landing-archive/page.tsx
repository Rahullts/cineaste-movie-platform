import type { Metadata } from "next";
import { LandingArchivePage } from "@/components/landing-archive/landing-page";

export const metadata: Metadata = {
  title: "CIMA — 3D Scroll Landing Archive",
  description:
    "Preserved standalone build of the persistent WebGL 3D scroll landing page for CIMA.",
};

export default function LandingArchiveRoute() {
  return <LandingArchivePage allowAuthenticatedPreview={true} />;
}
