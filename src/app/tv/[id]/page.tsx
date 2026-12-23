import { AppShell } from "@/components/layout/app-shell";
import TvDetailClient from "./tv-detail-client";

export default async function TvDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AppShell>
      <TvDetailClient id={id} />
    </AppShell>
  );
}
