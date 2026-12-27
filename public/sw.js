/* eslint-disable no-restricted-globals */
// CIMA Progressive Web App Service Worker
// - Enables Android Chrome WebAPK installation & Web Share Target (POST /share-target)
// - Stores only sanitized incoming share payloads temporarily in Cache API (auto-expired)
// - Never stores video binaries, auth tokens, API responses, or private library records
// - Uses network-first navigation so app updates are always fresh

const SHELL_CACHE = "cima-shell-v1";
const SHARE_INBOX_CACHE = "cima-share-inbox-v1";
const SHARE_TTL_MS = 30 * 60 * 1000; // 30 minutes max retention
const SHARE_DEDUPE_WINDOW_MS = 15 * 1000; // 15s duplicate intent guard
const MAX_TEXT_LEN = 4000;
const MAX_TITLE_LEN = 500;
const MAX_URL_LEN = 2048;
const MAX_MEDIA_ITEMS = 6;
const MAX_IMAGE_PREVIEW_BYTES = 2 * 1024 * 1024; // 2 MB cap for optional screenshot preview

function safeStr(val, maxLen) {
  if (typeof val !== "string") return "";
  return val.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, maxLen);
}

function fingerprintShare(title, text, url, mediaMeta) {
  const raw = JSON.stringify({
    t: title.toLowerCase(),
    x: text.toLowerCase(),
    u: url,
    m: mediaMeta.map((f) => `${f.name}:${f.type}:${f.size}`),
  });
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < raw.length; i += 1) {
    const ch = raw.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, "0")}${h2.toString(16).padStart(8, "0")}`;
}

async function pruneExpiredShares(cache) {
  try {
    const keys = await cache.keys();
    const now = Date.now();
    await Promise.all(
      keys.map(async (req) => {
        try {
          const res = await cache.match(req);
          if (!res) return;
          const storedAt = Number(res.headers.get("x-cima-stored-at") || "0");
          if (storedAt > 0 && now - storedAt > SHARE_TTL_MS) {
            await cache.delete(req);
          }
        } catch {
          // Ignore individual cache read errors
        }
      })
    );
  } catch {
    // Ignore cache pruning errors
  }
}

async function handleShareTargetPost(request) {
  try {
    const formData = await request.formData();
    const title = safeStr(String(formData.get("title") || ""), MAX_TITLE_LEN);
    const text = safeStr(String(formData.get("text") || ""), MAX_TEXT_LEN);
    const url = safeStr(String(formData.get("url") || ""), MAX_URL_LEN);

    const rawFiles = [
      ...formData.getAll("media"),
      ...formData.getAll("files"),
      ...formData.getAll("file"),
    ].filter((entry) => entry && typeof entry === "object" && "size" in entry && "type" in entry);

    const mediaMeta = [];
    let previewImageFile = null;

    for (const f of rawFiles.slice(0, MAX_MEDIA_ITEMS)) {
      const mime = safeStr(String(f.type || "application/octet-stream"), 100).toLowerCase();
      const name = safeStr(String(f.name || "shared-file"), 160);
      const size = Number.isFinite(Number(f.size)) ? Math.max(0, Number(f.size)) : 0;
      const kind = mime.startsWith("image/") ? "image" : mime.startsWith("video/") ? "video" : "other";
      mediaMeta.push({ name, type: mime, size, kind });
      if (!previewImageFile && kind === "image" && size > 0 && size <= MAX_IMAGE_PREVIEW_BYTES) {
        previewImageFile = f;
      }
    }

    const fingerprint = fingerprintShare(title, text, url, mediaMeta);
    const cache = await caches.open(SHARE_INBOX_CACHE);
    await pruneExpiredShares(cache);

    // Deduplicate rapid repeated share intents with identical payload
    const now = Date.now();
    const dedupeKey = `/_share_inbox_dedupe/${fingerprint}`;
    const existingDedupe = await cache.match(dedupeKey);
    if (existingDedupe) {
      try {
        const meta = await existingDedupe.json();
        if (meta && meta.shareId && now - Number(meta.createdAt || 0) <= SHARE_DEDUPE_WINDOW_MS) {
          return Response.redirect(`/share-target?shareId=${encodeURIComponent(meta.shareId)}`, 303);
        }
      } catch {
        // Proceed with fresh record
      }
    }

    const randomPart = Math.random().toString(36).slice(2, 8);
    const shareId = `sh-${now.toString(36)}-${fingerprint.slice(0, 8)}-${randomPart}`;
    let hasPreviewImage = false;

    if (previewImageFile) {
      try {
        const previewRes = new Response(previewImageFile, {
          headers: {
            "Content-Type": previewImageFile.type || "image/png",
            "x-cima-stored-at": String(now),
          },
        });
        await cache.put(`/_share_inbox_media/${shareId}`, previewRes);
        hasPreviewImage = true;
      } catch {
        hasPreviewImage = false;
      }
    }

    const payload = {
      shareId,
      fingerprint,
      title,
      text,
      url,
      mediaMeta,
      hasPreviewImage,
      receivedAt: new Date(now).toISOString(),
      source: "sw",
    };

    await cache.put(
      `/_share_inbox/${shareId}`,
      new Response(JSON.stringify(payload), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "no-store",
          "x-cima-stored-at": String(now),
        },
      })
    );

    await cache.put(
      dedupeKey,
      new Response(JSON.stringify({ shareId, createdAt: now }), {
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "x-cima-stored-at": String(now),
        },
      })
    );

    return Response.redirect(`/share-target?shareId=${encodeURIComponent(shareId)}`, 303);
  } catch {
    return Response.redirect("/share-target?error=share_read_failed", 303);
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) =>
        cache.addAll([
          "/manifest.webmanifest",
          "/icons/icon-192.png",
          "/icons/icon-512.png",
        ])
      )
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("cima-shell-") && name !== SHELL_CACHE)
            .map((name) => caches.delete(name))
        )
      )
      .then(() => caches.open(SHARE_INBOX_CACHE).then((c) => pruneExpiredShares(c)))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  let url;
  try {
    url = new URL(req.url);
  } catch {
    return;
  }

  // Strictly same-origin requests only
  if (url.origin !== self.location.origin) return;

  // Web Share Target POST receiver
  if (req.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(handleShareTargetPost(req));
    return;
  }

  // Never intercept API calls, auth callbacks, or non-GET requests
  if (
    req.method !== "GET" ||
    url.pathname.startsWith("/api/") ||
    url.pathname.startsWith("/auth/") ||
    url.pathname.startsWith("/_share_inbox")
  ) {
    return;
  }

  // Network-first for navigation so users always get fresh code & auth state
  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req).catch(
        () =>
          new Response(
            `<!doctype html><html lang="en" class="dark"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>CIMA — Offline</title><style>body{margin:0;min-height:100dvh;display:grid;place-items:center;background:#08080A;color:#F5F5F7;font-family:'DM Sans',system-ui,-apple-system,sans-serif;padding:24px;text-align:center}.card{max-width:340px;background:#121216;border-radius:24px;padding:28px}.btn{display:inline-block;margin-top:16px;padding:10px 22px;border-radius:999px;background:#F5F5F7;color:#08080A;text-decoration:none;font-weight:600;font-size:13.5px}</style></head><body><div class="card"><h1 style="font-size:20px;margin:0 0 8px">You appear to be offline</h1><p style="font-size:13.5px;color:#A1A1AA;margin:0">Reconnect to identify shared recommendations and sync your watchlist.</p><a class="btn" href="">Retry</a></div></body></html>`,
            {
              status: 503,
              headers: { "Content-Type": "text/html; charset=utf-8" },
            }
          )
      )
    );
  }
});
