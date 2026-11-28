import { AppShell } from "@/components/layout/app-shell";
import PersonDetailClient from "./person-detail-client";

export default async function PersonDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <AppShell>
      <PersonDetailClient id={id} />
    </AppShell>
  );
}
