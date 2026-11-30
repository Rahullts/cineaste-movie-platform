"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface TiltCard3DProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode;
  /** Max tilt angle in degrees on hover */
  maxTilt?: number;
  /** Subtle scale lift on pointer hover */
  hoverScale?: number;
  /** Disable 3D rotation when card is purely informational */
  disabled?: boolean;
  /** Apply glowing specular highlight following pointer */
  sheen?: boolean;
}

/**
 * GPU-composited cursor-reactive 3D perspective stage.
 * Uses only transform & opacity so scrolling remains buttery smooth,
 * and honors prefers-reduced-motion.
 */
export function TiltCard3D({
  children,
  maxTilt = 8,
  hoverScale = 1.025,
  disabled = false,
  sheen = true,
  className,
  style,
  onMouseMove,
  onMouseLeave,
  ...rest
}: TiltCard3DProps) {
  const cardRef = React.useRef<HTMLDivElement>(null);
  const [tilt, setTilt] = React.useState<{ rx: number; ry: number; px: number; py: number; active: boolean }>({
    rx: 0,
    ry: 0,
    px: 50,
    py: 50,
    active: false,
  });

  const handlePointerMove = (e: React.MouseEvent<HTMLDivElement>) => {
    onMouseMove?.(e);
    if (disabled || typeof window === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches) return;
    if (window.matchMedia?.("(pointer: coarse)")?.matches) return;

    const el = cardRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    const ry = (nx - 0.5) * maxTilt * 2;
    const rx = (0.5 - ny) * maxTilt * 2;

    setTilt({
      rx: Number(rx.toFixed(2)),
      ry: Number(ry.toFixed(2)),
      px: Math.round(nx * 100),
      py: Math.round(ny * 100),
      active: true,
    });
  };

  const handlePointerLeave = (e: React.MouseEvent<HTMLDivElement>) => {
    onMouseLeave?.(e);
    setTilt((prev) => ({ ...prev, rx: 0, ry: 0, active: false }));
  };

  return (
    <div
      ref={cardRef}
      onMouseMove={handlePointerMove}
      onMouseLeave={handlePointerLeave}
      className={cn("cinema-3d-stage", className)}
      {...rest}
    >
      <div
        className="cinema-3d-tilt relative w-full h-full"
        style={{
          ...style,
          transform: tilt.active
            ? `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale3d(${hoverScale}, ${hoverScale}, 1)`
            : "rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)",
        }}
      >
        {children}
        {sheen && (
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-300 z-20",
              tilt.active ? "opacity-100" : "opacity-0"
            )}
            style={{
              background: `radial-gradient(circle at ${tilt.px}% ${tilt.py}%, rgba(255, 255, 255, 0.24), transparent 58%)`,
              mixBlendMode: "soft-light",
            }}
          />
        )}
      </div>
    </div>
  );
}
