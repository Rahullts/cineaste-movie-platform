import * as React from "react";
import { AppShell } from "@/components/layout/app-shell";
import EpisodeDetailClient from "./episode-detail-client";

export const metadata = {
  title: "Episode Details | Cineaste",
  description:
    "Explore full episode synopsis, air date, runtime, guest stars, director and writer credits, and watched progress.",
};

export default async function TvEpisodeDetailPage({
  params,
}: {
  params: Promise<{ id: string; season: string; episode: string }>;
}) {
  const { id, season, episode } = await params;
  return (
    <AppShell>
      <EpisodeDetailClient id={id} season={season} episode={episode} />
    </AppShell>
  );
}
