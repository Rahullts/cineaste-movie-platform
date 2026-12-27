import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { recognizeSharedContent } from "@/lib/share/recognition-pipeline";
import { sanitizeControlChars } from "@/lib/share/url-utils";
import type { MediaType } from "@/types";
import type { IncomingSharePayload, SharedMediaMeta } from "@/lib/share/types";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const title = sanitizeControlChars(typeof body?.title === "string" ? body.title : "", 500);
  const text = sanitizeControlChars(typeof body?.text === "string" ? body.text : "", 4000);
  const url = sanitizeControlChars(typeof body?.url === "string" ? body.url : "", 2048);
  const overrideQuery = sanitizeControlChars(
    typeof body?.overrideQuery === "string" ? body.overrideQuery : "",
    160
  );
  const shareId = sanitizeControlChars(typeof body?.shareId === "string" ? body.shareId : "", 120);
  const preferredType: MediaType | undefined =
    body?.preferredType === "tv" ? "tv" : body?.preferredType === "movie" ? "movie" : undefined;

  const rawMedia = Array.isArray(body?.mediaMeta) ? body.mediaMeta : [];
  const mediaMeta: SharedMediaMeta[] = rawMedia.slice(0, 6).map((item: any) => ({
    name: sanitizeControlChars(String(item?.name || "media"), 160),
    type: sanitizeControlChars(String(item?.type || "application/octet-stream"), 100),
    size: Number.isFinite(Number(item?.size)) ? Math.max(0, Number(item.size)) : 0,
    kind: item?.kind === "image" ? "image" : item?.kind === "video" ? "video" : "other",
  }));

  if (!title && !text && !url && !overrideQuery && mediaMeta.length === 0) {
    return NextResponse.json(
      { error: "No shared content received." },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  // Optional authenticated catalogue lookup (non-blocking if unconfigured or guest)
  let supabase = null;
  try {
    supabase = await createClient();
  } catch {
    supabase = null;
  }

  const payload: IncomingSharePayload = {
    shareId: shareId || undefined,
    title,
    text,
    url,
    mediaMeta,
  };

  try {
    const result = await recognizeSharedContent(payload, {
      overrideQuery: overrideQuery || undefined,
      preferredType,
      supabase,
    });
    return NextResponse.json(result, {
      status: 200,
      headers: {
        "Cache-Control": "no-store, max-age=0",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json(
      { error: "Unable to analyze shared content right now. Please try manual search." },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}
