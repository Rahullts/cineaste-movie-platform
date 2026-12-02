import type { Metadata } from "next";
import { LandingArchivePage } from "@/components/landing-archive/landing-page";

export const metadata: Metadata = {
  title: "Cineaste — 3D Scroll Landing Archive",
  description:
    "Preserved standalone build of the persistent WebGL 3D scroll landing page for Cineaste.",
};

export default function LandingArchiveRoute() {
  return <LandingArchivePage allowAuthenticatedPreview={true} />;
}
