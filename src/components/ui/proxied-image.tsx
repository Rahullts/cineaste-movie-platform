"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface ProxiedImageProps
  extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, "src" | "onLoad" | "onError"> {
  src?: string | null;
  fallback?: React.ReactNode;
  wrapperClassName?: string;
  skeletonClassName?: string;
}

/**
 * Lightweight image renderer with shimmer placeholder, instant cached-paint check,
 * and declarative fallback node when an upstream image cannot be loaded.
 */
export function ProxiedImage({
  src,
  alt = "",
  className,
  wrapperClassName,
  skeletonClassName,
  fallback = null,
  loading,
  fetchPriority,
  decoding = "async",
  ...rest
}: ProxiedImageProps) {
  const imgRef = React.useRef<HTMLImageElement | null>(null);
  const [status, setStatus] = React.useState<"loading" | "loaded" | "error">("loading");

  const syncFromElement = React.useCallback((el: HTMLImageElement | null) => {
    if (!el || !src) return;
    if (el.complete) {
      setStatus(el.naturalWidth > 0 ? "loaded" : "error");
    }
  }, [src]);

  React.useEffect(() => {
    if (!src) {
      setStatus("error");
      return;
    }
    const el = imgRef.current;
    if (el && el.complete) {
      setStatus(el.naturalWidth > 0 ? "loaded" : "error");
    } else {
      setStatus("loading");
    }
  }, [src]);

  const setCombinedRef = React.useCallback(
    (node: HTMLImageElement | null) => {
      imgRef.current = node;
      syncFromElement(node);
    },
    [syncFromElement]
  );

  if (!src || status === "error") {
    return fallback ? <>{fallback}</> : null;
  }

  return (
    <span className={cn("relative block w-full h-full overflow-hidden", wrapperClassName)}>
      {status === "loading" && (
        <span
          aria-hidden="true"
          className={cn(
            "absolute inset-0 bg-gradient-to-br from-[#101715] via-[#171F1C] to-[#101715] animate-pulse",
            skeletonClassName
          )}
        />
      )}
      <img
        ref={setCombinedRef}
        src={src}
        alt={alt}
        loading={loading}
        fetchPriority={fetchPriority}
        decoding={decoding}
        onLoad={() => setStatus("loaded")}
        onError={() => setStatus("error")}
        className={cn(
          "transition-opacity duration-300 ease-out",
          status === "loaded" ? "opacity-100" : "opacity-0",
          className
        )}
        {...rest}
      />
    </span>
  );
}
