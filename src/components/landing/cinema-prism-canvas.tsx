"use client";

import * as React from "react";
import { Pause, Play, Rotate3D } from "lucide-react";

export type PetalPaletteKey = "emerald" | "violet" | "amber" | "rose";

const PALETTES: Record<
  PetalPaletteKey,
  {
    primary: [number, number, number];
    secondary: [number, number, number];
    accent: [number, number, number];
    label: string;
  }
> = {
  emerald: {
    primary: [0, 216, 120],
    secondary: [56, 189, 248],
    accent: [168, 85, 247],
    label: "Emerald & Azure Aura",
  },
  violet: {
    primary: [168, 85, 247],
    secondary: [251, 113, 133],
    accent: [56, 189, 248],
    label: "Violet & Iris Prism",
  },
  amber: {
    primary: [251, 191, 36],
    secondary: [251, 113, 133],
    accent: [0, 216, 120],
    label: "Solar Gold & Rose",
  },
  rose: {
    primary: [251, 113, 133],
    secondary: [168, 85, 247],
    accent: [255, 255, 255],
    label: "Crimson & Pearl Specular",
  },
};

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface FaceDef {
  indices: [number, number, number];
  tint: "primary" | "secondary" | "accent" | "white";
}

function buildCrystalGeometry(): { vertices: Vec3[]; faces: FaceDef[] } {
  const vertices: Vec3[] = [];
  const faces: FaceDef[] = [];

  vertices.push({ x: 0, y: -1.36, z: 0 });
  vertices.push({ x: 0, y: 1.36, z: 0 });

  const sides = 8;
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    vertices.push({
      x: Math.cos(a) * 0.82,
      y: -0.4,
      z: Math.sin(a) * 0.82,
    });
  }
  for (let i = 0; i < sides; i++) {
    const a = ((i + 0.5) / sides) * Math.PI * 2;
    vertices.push({
      x: Math.cos(a) * 0.88,
      y: 0.4,
      z: Math.sin(a) * 0.88,
    });
  }

  const tints: Array<"primary" | "secondary" | "accent" | "white"> = [
    "white",
    "primary",
    "secondary",
    "accent",
  ];

  for (let i = 0; i < sides; i++) {
    const next = (i + 1) % sides;
    const u0 = 2 + i;
    const u1 = 2 + next;
    const l0 = 10 + i;
    const l1 = 10 + next;

    faces.push({ indices: [0, u1, u0], tint: tints[i % 2 === 0 ? 0 : 1] });
    faces.push({ indices: [u0, u1, l0], tint: tints[(i + 1) % tints.length] });
    faces.push({ indices: [u1, l1, l0], tint: tints[(i + 2) % tints.length] });
    faces.push({ indices: [1, l0, l1], tint: tints[i % 2 === 0 ? 2 : 0] });
  }

  return { vertices, faces };
}

const CRYSTAL = buildCrystalGeometry();

function rotatePoint(p: Vec3, rx: number, ry: number, rz: number): Vec3 {
  const cy = Math.cos(ry);
  const sy = Math.sin(ry);
  const x1 = p.x * cy + p.z * sy;
  const z1 = -p.x * sy + p.z * cy;
  const y1 = p.y;

  const cx = Math.cos(rx);
  const sx = Math.sin(rx);
  const y2 = y1 * cx - z1 * sx;
  const z2 = y1 * sx + z1 * cx;
  const x2 = x1;

  const cz = Math.cos(rz);
  const sz = Math.sin(rz);
  return {
    x: x2 * cz - y2 * sz,
    y: x2 * sz + y2 * cz,
    z: z2,
  };
}

function rgba(rgb: [number, number, number], a: number) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a.toFixed(3)})`;
}

export interface CinemaPrismCanvasProps {
  palette?: PetalPaletteKey;
  className?: string;
  deferOffscreenRendering?: boolean;
  compactControls?: boolean;
}

/**
 * Dual-Shell Interactive 3D Sculpture:
 * - Iridescent faceted crystal core (Alex Barashkov / objekt chrome-glass rim)
 * - Volumetric helical film-cube ribbon expanding with scroll (TDA / ANIMATE motif)
 * - Orbiting chromatic color petals & eclipse white specular aperture halo (Argus motif)
 */
export function CinemaPrismCanvas({
  palette = "emerald",
  className = "",
  deferOffscreenRendering = false,
  compactControls = false,
}: CinemaPrismCanvasProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [isPaused, setIsPaused] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);

  const stateRef = React.useRef({
    yaw: 0.45,
    pitch: 0.28,
    roll: -0.18,
    targetYawOffset: 0,
    targetPitchOffset: 0,
    isDragging: false,
    lastPointerX: 0,
    lastPointerY: 0,
    dragSpinY: 0,
    dragSpinX: 0,
    scrollBoost: 0,
    inView: true,
    contentSkipped: false,
    paletteKey: palette,
  });

  stateRef.current.paletteKey = palette;

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateRM = () => {
      const domReduced = document.documentElement.classList.contains("reduce-motion");
      setReducedMotion(mq.matches || domReduced);
    };
    updateRM();
    mq.addEventListener("change", updateRM);
    const mo = new MutationObserver(updateRM);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      mq.removeEventListener("change", updateRM);
      mo.disconnect();
    };
  }, []);

  React.useEffect(() => {
    const onScroll = () => {
      stateRef.current.scrollBoost = (window.scrollY || 0) * 0.0024;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let width = 360;
    let height = 360;
    let dpr = 1;
    let rafId: number | null = null;
    let lastTime = performance.now();

    const resize = () => {
      const rect = container.getBoundingClientRect();
      width = Math.max(220, rect.width);
      height = Math.max(220, rect.height);
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
    };

    const drawFrame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const s = stateRef.current;
      const shouldAnimate = !isPaused && !reducedMotion && s.inView && !s.contentSkipped;
      if (shouldAnimate) {
        s.yaw += dt * 0.44 + s.dragSpinY * dt * 2.2;
        s.pitch += s.dragSpinX * dt * 1.6;
        s.dragSpinY *= 0.94;
        s.dragSpinX *= 0.94;
      }

      const activePalette = PALETTES[s.paletteKey] || PALETTES.emerald;
      const rx = s.pitch + s.targetPitchOffset * 0.35 + Math.sin(s.yaw * 0.7) * 0.08;
      const ry = s.yaw + s.targetYawOffset * 0.55 + s.scrollBoost;
      const rz = s.roll + Math.cos(s.yaw * 0.45) * 0.06;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      const cx = width * 0.5;
      const cy = height * 0.5;
      const scale = Math.min(width, height) * 0.285;
      const camDist = 4.7;
      const light = { x: -0.52, y: -0.68, z: 0.85 };
      const lLen = Math.hypot(light.x, light.y, light.z);
      light.x /= lLen;
      light.y /= lLen;
      light.z /= lLen;

      // 1. Eclipse Halo & Ambient Chromatic Bloom (Argus / objekt inspired)
      const bgGlow = ctx.createRadialGradient(cx, cy, scale * 0.14, cx, cy, scale * 2.25);
      bgGlow.addColorStop(0, "rgba(255, 255, 255, 0.2)");
      bgGlow.addColorStop(0.28, rgba(activePalette.primary, 0.26));
      bgGlow.addColorStop(0.58, rgba(activePalette.secondary, 0.16));
      bgGlow.addColorStop(0.82, rgba(activePalette.accent, 0.08));
      bgGlow.addColorStop(1, "rgba(5, 6, 10, 0)");
      ctx.fillStyle = bgGlow;
      ctx.fillRect(0, 0, width, height);

      // Sweeping Eclipse Rim Ring in background
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 1.38, 0, Math.PI * 2);
      const eclipseGrad = ctx.createLinearGradient(cx - scale, cy - scale, cx + scale, cy + scale);
      eclipseGrad.addColorStop(0, "rgba(255, 255, 255, 0.42)");
      eclipseGrad.addColorStop(0.5, rgba(activePalette.primary, 0.28));
      eclipseGrad.addColorStop(1, rgba(activePalette.secondary, 0.08));
      ctx.strokeStyle = eclipseGrad;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();

      interface RenderItem {
        depth: number;
        draw: () => void;
      }

      const items: RenderItem[] = [];
      const scrollSpread = Math.min(0.45, s.scrollBoost * 0.12);

      // 2. Volumetric Cube-Frame Helix Ribbon (TDA / ANIMATE inspired)
      const ribbonCount = 14;
      const paletteCycle: [number, number, number][] = [
        activePalette.primary,
        activePalette.secondary,
        activePalette.accent,
        [255, 255, 255],
      ];

      for (let i = 0; i < ribbonCount; i++) {
        const t = i / ribbonCount;
        const theta = t * Math.PI * 2 + ry * 0.72;
        const radius = 1.54 + scrollSpread + Math.sin(t * Math.PI * 4) * 0.12;
        const shardPos = rotatePoint(
          {
            x: Math.cos(theta) * radius,
            y: Math.sin(theta * 2) * 0.58,
            z: Math.sin(theta) * radius,
          },
          rx * 0.58 + 0.36,
          0,
          rz * 0.85
        );
        const persp = camDist / (camDist + shardPos.z);
        const px = cx + shardPos.x * scale * persp;
        const py = cy + shardPos.y * scale * persp;
        const sz = scale * (0.16 + (i % 3) * 0.04) * persp;
        const col = paletteCycle[i % paletteCycle.length];

        items.push({
          depth: shardPos.z,
          draw: () => {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(theta * 0.6 + rx);
            const g = ctx.createLinearGradient(-sz, -sz, sz, sz);
            g.addColorStop(0, "rgba(255, 255, 255, 0.78)");
            g.addColorStop(0.45, rgba(col, 0.44));
            g.addColorStop(1, rgba(activePalette.secondary, 0.12));
            ctx.fillStyle = g;
            ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.roundRect(-sz * 0.65, -sz * 0.48, sz * 1.3, sz * 0.96, Math.max(2, sz * 0.24));
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          },
        });
      }

      // 3. Sculpted Orbiting Color Petals
      const petalCount = 8;
      for (let i = 0; i < petalCount; i++) {
        const theta = (i / petalCount) * Math.PI * 2 - ry * 0.45;
        const ringRadius = 1.38 + (i % 2) * 0.24;
        const pCenter = rotatePoint(
          {
            x: Math.cos(theta) * ringRadius,
            y: Math.cos(theta * 2) * 0.3,
            z: Math.sin(theta) * ringRadius,
          },
          rx * 0.45 - 0.32,
          0,
          rz * 0.6
        );
        const persp = camDist / (camDist + pCenter.z);
        const px = cx + pCenter.x * scale * persp;
        const py = cy + pCenter.y * scale * persp;
        const petalScale = scale * 0.42 * persp;
        const col = paletteCycle[(i + 1) % paletteCycle.length];

        items.push({
          depth: pCenter.z,
          draw: () => {
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(theta * 0.45 + rx);
            const grad = ctx.createLinearGradient(-petalScale, -petalScale * 0.4, petalScale, petalScale * 0.4);
            grad.addColorStop(0, "rgba(255, 255, 255, 0.62)");
            grad.addColorStop(0.38, rgba(col, 0.36));
            grad.addColorStop(1, rgba(col, 0.05));
            ctx.fillStyle = grad;
            ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
            ctx.lineWidth = 0.95;
            ctx.beginPath();
            ctx.ellipse(0, 0, petalScale * 0.72, petalScale * 0.25, 0.3, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          },
        });
      }

      // 4. Inner Iridescent 3D Crystal Facets
      const projected = CRYSTAL.vertices.map((v) => {
        const rv = rotatePoint(v, rx, ry, rz);
        const persp = camDist / (camDist + rv.z);
        return {
          x: cx + rv.x * scale * persp,
          y: cy + rv.y * scale * persp,
          z: rv.z,
          wx: rv.x,
          wy: rv.y,
          wz: rv.z,
        };
      });

      for (const f of CRYSTAL.faces) {
        const a = projected[f.indices[0]];
        const b = projected[f.indices[1]];
        const c = projected[f.indices[2]];

        const ux = b.wx - a.wx;
        const uy = b.wy - a.wy;
        const uz = b.wz - a.wz;
        const vx = c.wx - a.wx;
        const vy = c.wy - a.wy;
        const vz = c.wz - a.wz;

        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nLen = Math.hypot(nx, ny, nz) || 1;
        nx /= nLen;
        ny /= nLen;
        nz /= nLen;

        const facingCamera = nz > -0.25;
        const diffuse = Math.max(0.08, nx * light.x + ny * light.y + nz * light.z);
        const specular = Math.pow(Math.max(0, diffuse), 4.5);
        const depth = (a.z + b.z + c.z) / 3;

        const baseColor =
          f.tint === "white"
            ? ([248, 251, 255] as [number, number, number])
            : f.tint === "primary"
              ? activePalette.primary
              : f.tint === "secondary"
                ? activePalette.secondary
                : activePalette.accent;

        items.push({
          depth,
          draw: () => {
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.lineTo(c.x, c.y);
            ctx.closePath();

            const fillAlpha = facingCamera
              ? 0.16 + diffuse * 0.36 + specular * 0.38
              : 0.06 + diffuse * 0.1;

            const fg = ctx.createLinearGradient(a.x, a.y, c.x, c.y);
            fg.addColorStop(
              0,
              rgba([255, 255, 255], Math.min(0.94, fillAlpha * 0.78 + specular * 0.46))
            );
            fg.addColorStop(0.54, rgba(baseColor, Math.min(0.86, fillAlpha)));
            fg.addColorStop(1, rgba(activePalette.secondary, Math.min(0.7, fillAlpha * 0.78)));

            ctx.fillStyle = fg;
            ctx.fill();

            ctx.strokeStyle =
              facingCamera && specular > 0.24
                ? "rgba(255, 255, 255, 0.85)"
                : "rgba(255, 255, 255, 0.24)";
            ctx.lineWidth = facingCamera ? 1.2 : 0.65;
            ctx.stroke();
          },
        });
      }

      // Painter's depth sort far-to-near
      items.sort((i1, i2) => i2.depth - i1.depth);
      for (const item of items) {
        item.draw();
      }

      // Specular Cinema Aperture Ring overlay
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, scale * 0.32, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.5)";
      ctx.lineWidth = 1.2;
      ctx.setLineDash([4, 6]);
      ctx.stroke();
      ctx.restore();
    };

    const tick = (now: number) => {
      drawFrame(now);
      const s = stateRef.current;
      if (!isPaused && !reducedMotion && s.inView && !s.contentSkipped) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const ensureLoop = () => {
      const s = stateRef.current;
      if (!isPaused && !reducedMotion && s.inView && !s.contentSkipped) {
        if (rafId === null) {
          lastTime = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        drawFrame(performance.now());
      }
    };

    resize();
    drawFrame(performance.now());
    ensureLoop();

    const ro = new ResizeObserver(() => {
      resize();
      drawFrame(performance.now());
    });
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          stateRef.current.inView = entry.isIntersecting;
          ensureLoop();
        }
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    const onCVChange = (event: Event) => {
      const cvEvent = event as Event & { skipped?: boolean };
      stateRef.current.contentSkipped = Boolean(cvEvent.skipped);
      ensureLoop();
    };
    container.addEventListener("contentvisibilityautostatechange", onCVChange);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      container.removeEventListener("contentvisibilityautostatechange", onCVChange);
    };
  }, [isPaused, reducedMotion, palette]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stateRef.current.isDragging = true;
    stateRef.current.lastPointerX = e.clientX;
    stateRef.current.lastPointerY = e.clientY;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    stateRef.current.targetYawOffset = nx;
    stateRef.current.targetPitchOffset = ny;

    if (stateRef.current.isDragging) {
      const dx = e.clientX - stateRef.current.lastPointerX;
      const dy = e.clientY - stateRef.current.lastPointerY;
      stateRef.current.lastPointerX = e.clientX;
      stateRef.current.lastPointerY = e.clientY;
      stateRef.current.yaw += dx * 0.011;
      stateRef.current.pitch += dy * 0.008;
      stateRef.current.dragSpinY = dx * 0.14;
      stateRef.current.dragSpinX = dy * 0.1;
    }
  };

  const handlePointerUp = () => {
    stateRef.current.isDragging = false;
  };

  const handlePointerLeave = () => {
    stateRef.current.isDragging = false;
    stateRef.current.targetYawOffset = 0;
    stateRef.current.targetPitchOffset = 0;
  };

  const activeInfo = PALETTES[palette] || PALETTES.emerald;

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className={`relative select-none touch-pan-y cursor-grab active:cursor-grabbing ${className}`}
      style={
        deferOffscreenRendering
          ? { contentVisibility: "auto", containIntrinsicSize: "auto 380px" }
          : undefined
      }
      role="img"
      aria-label={`Interactive 3D Cineaste Aperture Prism & Cube Helix with ${activeInfo.label}`}
    >
      <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />

      {/* Accessible WCAG 2.2.2 Pause / Play control + Interactive 3D cue */}
      <div
        className={`absolute inset-x-2.5 flex items-center justify-between gap-1.5 pointer-events-none ${
          compactControls ? "bottom-2" : "bottom-2.5"
        }`}
      >
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md text-[11px] font-medium text-white/95 whitespace-nowrap">
          <Rotate3D className="w-3.5 h-3.5 text-[#00D878] shrink-0" />
          <span>Drag 3D</span>
        </span>

        {!reducedMotion && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setIsPaused((prev) => !prev);
            }}
            aria-label={isPaused ? "Play 3D sculpture animation" : "Pause 3D sculpture animation"}
            className="pointer-events-auto inline-flex items-center gap-1 min-h-[32px] px-2.5 py-1 rounded-full bg-white/95 hover:bg-white text-[#090D16] text-[11px] font-semibold shadow-lg transition cursor-pointer whitespace-nowrap"
          >
            {isPaused ? (
              <>
                <Play className="w-3 h-3 fill-current shrink-0" />
                <span>Play 3D</span>
              </>
            ) : (
              <>
                <Pause className="w-3 h-3 fill-current shrink-0" />
                <span>Pause</span>
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}
