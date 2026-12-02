"use client";

import * as React from "react";
import * as THREE from "three";
import { Pause, Play, Rotate3D, Sparkles } from "lucide-react";

export type SculptureMode = "helix" | "knot" | "petals";

export interface WebGLShowcaseFilm {
  id: number;
  title: string;
  year: string;
  tag: string;
  poster: string;
}

export const WEBGL_HERO_FILMS: WebGLShowcaseFilm[] = [
  {
    id: 157336,
    title: "Interstellar",
    year: "2014",
    tag: "Sci-Fi Odyssey",
    poster: "/api/image?path=%2FgEU2QniE6E77NI6lCU6MxlNBvIx.jpg&w=w500",
  },
  {
    id: 335984,
    title: "Blade Runner 2049",
    year: "2017",
    tag: "Neo-Noir",
    poster: "/api/image?path=%2Fgajva2L0rPYkEWjzgFlBXCAVBE5.jpg&w=w500",
  },
  {
    id: 693134,
    title: "Dune: Part Two",
    year: "2024",
    tag: "Desert Epic",
    poster: "/api/image?path=%2F1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg&w=w500",
  },
  {
    id: 872585,
    title: "Oppenheimer",
    year: "2023",
    tag: "IMAX Drama",
    poster: "/api/image?path=%2F8Gxv8gSFCU0XGDykEGv7zR1n2ua.jpg&w=w500",
  },
  {
    id: 414906,
    title: "The Batman",
    year: "2022",
    tag: "Atmospheric Noir",
    poster: "/api/image?path=%2F74xTEgt7R36Fpooo50r9T25onhq.jpg&w=w500",
  },
  {
    id: 76341,
    title: "Mad Max: Fury Road",
    year: "2015",
    tag: "Kinetic Action",
    poster: "/api/image?path=%2F8tZYtuWezp8JbcsvHYO0O46tFbo.jpg&w=w500",
  },
];

export interface CinemaWebGLStageProps {
  mode: SculptureMode;
  onModeChange?: (mode: SculptureMode) => void;
  className?: string;
}

/**
 * Real-time Three.js GPU WebGL 3D cinema sculpture stage:
 * - Physical iridescent clearcoat faceted core + chrome torus-knot film ribbon
 * - Concentric gimbal rings + curved 3D glass color petals
 * - 6 live TMDB movie poster textures mounted onto 3D beveled slabs orbiting in Z
 * - Scroll-scrubbed & pointer-drag camera rig with offscreen IntersectionObserver pausing
 */
export function CinemaWebGLStage({
  mode,
  onModeChange,
  className = "",
}: CinemaWebGLStageProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [isPaused, setIsPaused] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [webglFailed, setWebglFailed] = React.useState(false);

  const stateRef = React.useRef({
    mode,
    isPaused: false,
    reducedMotion: false,
    inView: true,
    pointerX: 0,
    pointerY: 0,
    dragYaw: 0,
    dragPitch: 0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    scrollRatio: 0,
  });

  stateRef.current.mode = mode;
  stateRef.current.isPaused = isPaused;
  stateRef.current.reducedMotion = reducedMotion;

  React.useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const check = () => {
      const domReduced = document.documentElement.classList.contains("reduce-motion");
      setReducedMotion(mq.matches || domReduced);
    };
    check();
    mq.addEventListener("change", check);
    const mo = new MutationObserver(check);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
    return () => {
      mq.removeEventListener("change", check);
      mo.disconnect();
    };
  }, []);

  React.useEffect(() => {
    const onScroll = () => {
      const h = Math.max(1, window.innerHeight);
      stateRef.current.scrollRatio = Math.min(2.2, Math.max(0, (window.scrollY || 0) / h));
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: true,
        antialias: true,
        powerPreference: "high-performance",
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    if (!renderer.getContext()) {
      renderer.dispose();
      setWebglFailed(true);
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 60);
    camera.position.set(0, 0.15, 7.6);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.25;

    // Multi-hue cinematic studio light rig (White Key + Sapphire/Violet/Amber/Emerald rim lights)
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.75);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    keyLight.position.set(-4, 5, 6);
    scene.add(keyLight);

    const cyanRim = new THREE.PointLight(0x38bdf8, 18, 18, 1.5);
    cyanRim.position.set(4.5, 2.5, 3.2);
    scene.add(cyanRim);

    const roseVioletRim = new THREE.PointLight(0xc084fc, 16, 18, 1.5);
    roseVioletRim.position.set(-4.2, -2.5, 2.8);
    scene.add(roseVioletRim);

    const emeraldWarmRim = new THREE.PointLight(0x00d878, 12, 16, 1.6);
    emeraldWarmRim.position.set(2.8, -3.5, -2.2);
    scene.add(emeraldWarmRim);

    const amberHighlight = new THREE.PointLight(0xfbbf24, 10, 14, 1.6);
    amberHighlight.position.set(0, 4.2, -2.5);
    scene.add(amberHighlight);

    const masterGroup = new THREE.Group();
    scene.add(masterGroup);

    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Central Iridescent Faceted Crystal Aperture Core (flatShading highlights crystal planes!)
    const coreGeo = new THREE.IcosahedronGeometry(0.96, 1);
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      metalness: 0.2,
      roughness: 0.05,
      flatShading: true,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      iridescence: 1.0,
      iridescenceIOR: 1.85,
      reflectivity: 1.0,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    masterGroup.add(coreMesh);
    disposables.push(coreGeo, coreMat);

    // Chrome specular wireframe cage accenting the core facets
    const wireGeo = new THREE.IcosahedronGeometry(1.06, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.2,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    masterGroup.add(wireMesh);
    disposables.push(wireGeo, wireMat);

    // 2. Sculpted Glossy Metallic-Iridescent Torus-Knot Ribbon (TDA / objekt aesthetic)
    const knotGeo = new THREE.TorusKnotGeometry(1.48, 0.068, 220, 28, 2, 3);
    const knotMat = new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.72,
      roughness: 0.14,
      clearcoat: 1.0,
      iridescence: 1.0,
      iridescenceIOR: 1.45,
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    masterGroup.add(knotMesh);
    disposables.push(knotGeo, knotMat);

    // 3. Concentric Precision White / Platinum Gimbal Aperture Rings
    const ringColors = [0xffffff, 0x38bdf8, 0xc084fc];
    const gimbals: THREE.Mesh[] = [];
    ringColors.forEach((col, i) => {
      const rGeo = new THREE.TorusGeometry(2.15 + i * 0.28, 0.014, 16, 120);
      const rMat = new THREE.MeshStandardMaterial({
        color: col,
        metalness: 0.85,
        roughness: 0.2,
        transparent: true,
        opacity: 0.65 - i * 0.12,
      });
      const rMesh = new THREE.Mesh(rGeo, rMat);
      rMesh.rotation.set(0.45 * (i + 1), 0.35 * i, 0.2);
      masterGroup.add(rMesh);
      gimbals.push(rMesh);
      disposables.push(rGeo, rMat);
    });

    // 4. Organic Tapered 3D Sculpted Color Petals weaving around the ribbon
    const petalGroup = new THREE.Group();
    masterGroup.add(petalGroup);
    const petalPalette = [0x38bdf8, 0xc084fc, 0xfb7185, 0xfbbf24, 0x00d878, 0xffffff];
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, -0.52);
    petalShape.bezierCurveTo(0.32, -0.24, 0.34, 0.24, 0, 0.56);
    petalShape.bezierCurveTo(-0.34, 0.24, -0.32, -0.24, 0, -0.52);

    const petalBaseGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.024,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.014,
      bevelSegments: 3,
      curveSegments: 20,
    });
    petalBaseGeo.center();
    disposables.push(petalBaseGeo);

    const petals: THREE.Mesh[] = [];
    for (let i = 0; i < 8; i++) {
      const pMat = new THREE.MeshPhysicalMaterial({
        color: petalPalette[i % petalPalette.length],
        metalness: 0.25,
        roughness: 0.12,
        clearcoat: 1,
        iridescence: 0.9,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      });
      const pMesh = new THREE.Mesh(petalBaseGeo, pMat);
      const a = (i / 8) * Math.PI * 2;
      pMesh.position.set(Math.cos(a) * 1.95, Math.sin(a * 2) * 0.65, Math.sin(a) * 1.95);
      pMesh.lookAt(0, 0, 0);
      pMesh.rotateZ(0.5);
      petalGroup.add(pMesh);
      petals.push(pMesh);
      disposables.push(pMat);
    }

    // 5. Real 3D Floating Movie Poster Slabs mapped in WebGL space
    const posterGroup = new THREE.Group();
    masterGroup.add(posterGroup);
    const loader = new THREE.TextureLoader();
    const posterGeo = new THREE.PlaneGeometry(0.84, 1.26);
    const backGeo = new THREE.BoxGeometry(0.88, 1.3, 0.035);
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.8,
      roughness: 0.25,
    });
    disposables.push(posterGeo, backGeo, backMat);

    const posterCards: THREE.Group[] = [];
    WEBGL_HERO_FILMS.forEach((film, idx) => {
      const card = new THREE.Group();
      const frame = new THREE.Mesh(backGeo, backMat);
      card.add(frame);

      const frontMat = new THREE.MeshStandardMaterial({
        color: 0x1e293b,
        roughness: 0.35,
        metalness: 0.1,
      });
      disposables.push(frontMat);

      loader.load(film.poster, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        frontMat.color.setHex(0xffffff);
        frontMat.map = tex;
        frontMat.needsUpdate = true;
        disposables.push(tex);
      });

      const front = new THREE.Mesh(posterGeo, frontMat);
      front.position.z = 0.022;
      card.add(front);

      const angle = (idx / WEBGL_HERO_FILMS.length) * Math.PI * 2;
      card.position.set(
        Math.cos(angle) * 2.55,
        ((idx % 2 === 0 ? 1 : -1) * 0.45),
        Math.sin(angle) * 2.55
      );
      card.lookAt(0, card.position.y * 0.2, 0);
      card.rotateY(Math.PI);

      posterGroup.add(card);
      posterCards.push(card);
    });

    // 6. Floating Volumetric Cinema Dust Particles
    const starCount = 320;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      // Deterministic pseudo-random golden spiral distribution (zero SSR/CSR flicker)
      const t = (i + 0.5) / starCount;
      const incl = Math.acos(1 - 2 * t);
      const azim = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 3.2 + (i % 7) * 0.45;
      starPositions[i * 3] = Math.sin(incl) * Math.cos(azim) * r;
      starPositions[i * 3 + 1] = Math.sin(incl) * Math.sin(azim) * r * 0.8;
      starPositions[i * 3 + 2] = Math.cos(incl) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.032,
      transparent: true,
      opacity: 0.65,
    });
    const stars = new THREE.Points(starGeo, starMat);
    masterGroup.add(stars);
    disposables.push(starGeo, starMat);

    const resize = () => {
      const rect = container.getBoundingClientRect();
      const w = Math.max(280, rect.width);
      const h = Math.max(280, rect.height);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer?.setSize(w, h, false);
    };

    let rafId: number | null = null;
    let time = 0;
    let last = performance.now();

    const renderScene = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const s = stateRef.current;
      const activeMotion = !s.isPaused && !s.reducedMotion && s.inView;
      if (activeMotion) {
        time += dt;
      }

      const modeTargetKnotScale = s.mode === "knot" ? 1.18 : s.mode === "petals" ? 0.65 : 0.92;
      const modeTargetPosterRadius = s.mode === "helix" ? 2.55 : s.mode === "knot" ? 2.9 : 2.35;
      const modeTargetPetalScale = s.mode === "petals" ? 1.35 : 0.92;

      knotMesh.scale.lerp(
        new THREE.Vector3(modeTargetKnotScale, modeTargetKnotScale, modeTargetKnotScale),
        0.08
      );
      petalGroup.scale.lerp(
        new THREE.Vector3(modeTargetPetalScale, modeTargetPetalScale, modeTargetPetalScale),
        0.08
      );

      // Scroll-scrubbed & pointer-driven camera + sculpture animation
      const scrollSpin = s.scrollRatio * 1.65;
      masterGroup.rotation.y = time * 0.24 + s.dragYaw + s.pointerX * 0.35 + scrollSpin;
      masterGroup.rotation.x = 0.14 + s.dragPitch + s.pointerY * 0.22 - s.scrollRatio * 0.2;

      coreMesh.rotation.x = time * 0.45;
      coreMesh.rotation.y = -time * 0.38;
      wireMesh.rotation.copy(coreMesh.rotation);
      knotMesh.rotation.z = time * 0.18 + s.scrollRatio * 0.6;

      gimbals.forEach((g, idx) => {
        g.rotation.x += activeMotion ? dt * (0.16 + idx * 0.08) : 0;
        g.rotation.y += activeMotion ? dt * (0.12 - idx * 0.05) : 0;
      });

      // Gently breathe orbiting 3D poster ring based on scroll & mode
      posterCards.forEach((card, idx) => {
        const angle = (idx / posterCards.length) * Math.PI * 2 + time * 0.12;
        const radius = modeTargetPosterRadius + s.scrollRatio * 0.65;
        card.position.set(
          Math.cos(angle) * radius,
          Math.sin(angle * 2 + time * 0.5) * 0.42,
          Math.sin(angle) * radius
        );
        card.lookAt(0, card.position.y * 0.2, 0);
        card.rotateY(Math.PI);
      });

      // Camera softly tracks scroll depth
      camera.position.z = 7.45 - Math.min(1.6, s.scrollRatio * 1.15);
      camera.position.y = 0.15 + s.scrollRatio * 0.35;

      renderer?.render(scene, camera);
    };

    const tick = (now: number) => {
      renderScene(now);
      const s = stateRef.current;
      if (!s.isPaused && !s.reducedMotion && s.inView) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const syncLoop = () => {
      const s = stateRef.current;
      if (!s.isPaused && !s.reducedMotion && s.inView) {
        if (rafId === null) {
          last = performance.now();
          rafId = window.requestAnimationFrame(tick);
        }
      } else {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }
        renderScene(performance.now());
      }
    };

    resize();
    renderScene(performance.now());
    syncLoop();

    const ro = new ResizeObserver(() => {
      resize();
      renderScene(performance.now());
    });
    ro.observe(container);

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          stateRef.current.inView = entry.isIntersecting;
          syncLoop();
        }
      },
      { threshold: 0.02 }
    );
    io.observe(container);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      io.disconnect();
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, [isPaused, reducedMotion]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stateRef.current.isDragging = true;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastY = e.clientY;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    stateRef.current.pointerX = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    stateRef.current.pointerY = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;

    if (stateRef.current.isDragging) {
      const dx = e.clientX - stateRef.current.lastX;
      const dy = e.clientY - stateRef.current.lastY;
      stateRef.current.lastX = e.clientX;
      stateRef.current.lastY = e.clientY;
      stateRef.current.dragYaw += dx * 0.008;
      stateRef.current.dragPitch += dy * 0.006;
    }
  };

  const handlePointerUp = () => {
    stateRef.current.isDragging = false;
  };

  const handlePointerLeave = () => {
    stateRef.current.isDragging = false;
    stateRef.current.pointerX = 0;
    stateRef.current.pointerY = 0;
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      className={`relative select-none touch-pan-y cursor-grab active:cursor-grabbing ${className}`}
      role="region"
      aria-label="Interactive Three.js 3D Cineaste Cinema Sculpture & Poster Orbit"
    >
      {webglFailed ? (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[radial-gradient(circle_at_60%_45%,rgba(56,189,248,0.22),rgba(168,85,247,0.18)_45%,transparent_75%)]"
        />
      ) : (
        <canvas ref={canvasRef} className="block w-full h-full pointer-events-none" />
      )}

      {/* Minimal Floating 3D Sculpture Control Bar (Zero enclosing card box!) */}
      <div className="absolute bottom-4 right-4 sm:bottom-6 sm:right-6 z-20 flex flex-wrap items-center justify-end gap-2 pointer-events-auto">
        {onModeChange && (
          <div className="inline-flex items-center p-1 rounded-full bg-black/55 backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]">
            {(
              [
                { id: "helix", label: "Poster Helix" },
                { id: "knot", label: "Ribbon" },
                { id: "petals", label: "Color Petals" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => onModeChange(opt.id)}
                className={`px-3 py-1 rounded-full text-[11px] font-medium transition cursor-pointer ${
                  mode === opt.id
                    ? "bg-white text-[#090D16] font-bold shadow-sm"
                    : "text-white/75 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/55 backdrop-blur-xl text-[11px] font-medium text-white/80">
          <Rotate3D className="w-3.5 h-3.5 text-sky-400" />
          <span>Drag 3D Space</span>
        </span>

        {!reducedMotion && !webglFailed && (
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Play 3D sculpture animation" : "Pause 3D sculpture animation"}
            className="inline-flex items-center gap-1.5 min-h-[34px] px-3 py-1 rounded-full bg-white/95 hover:bg-white text-[#090D16] text-[11px] font-bold shadow-lg transition cursor-pointer"
          >
            {isPaused ? (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span>Play 3D</span>
              </>
            ) : (
              <>
                <Pause className="w-3 h-3 fill-current" />
                <span>Pause 3D</span>
              </>
            )}
          </button>
        )}
      </div>

      {/* Subtle Floating WebGL Specular Label Top-Right */}
      <div className="pointer-events-none hidden lg:flex items-center gap-1.5 absolute top-5 right-6 text-[11px] font-mono uppercase tracking-[0.2em] text-white/50">
        <Sparkles className="w-3 h-3 text-sky-300" />
        <span>Real-Time WebGL • 6 Posters in 3D Orbit</span>
      </div>
    </div>
  );
}
