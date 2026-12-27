"use client";

import * as React from "react";

/**
 * Registers the CIMA Progressive Web App service worker on secure origins
 * (HTTPS or localhost) so Android Chrome recognizes the app as installable
 * and enables Web Share Target POST handling.
 */
export function PwaRegister() {
  React.useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;

    const isLocalhost =
      window.location.hostname === "localhost" ||
      window.location.hostname === "127.0.0.1" ||
      window.location.hostname === "[::1]";
    if (window.location.protocol !== "https:" && !isLocalhost) return;

    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {
          // Non-fatal: server-side POST /share-target fallback remains active
        });
    };

    if (document.readyState === "complete") {
      register();
    } else {
      window.addEventListener("load", register, { once: true });
      return () => window.removeEventListener("load", register);
    }
  }, []);

  return null;
}
