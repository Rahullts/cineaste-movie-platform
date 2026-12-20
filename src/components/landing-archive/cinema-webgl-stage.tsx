"use client";

import * as React from "react";
import * as THREE from "three";
import { Pause, Play, Rotate3D } from "lucide-react";

export type SculptureMode = "auto" | "helix" | "knot" | "petals";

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

function clamp01(v: number) {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number) {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export interface PersistentCinemaWorld3DProps {
  mode: SculptureMode;
  onModeChange: (mode: SculptureMode) => void;
  activeChapterLabel?: string;
  scrollPercent?: number;
}

/**
 * Full-Viewport Persistent Three.js WebGL World (0% -> 100% Continuous Scroll Stage):
 * - Act I (0-18%): Obsidian space + full iridescent sculpture & poster helix on right
 * - Act II (18-42%): Studio Daylight White polarity shift + exploded 3D white faceted prism & ribbon on left
 * - Act III (42-66%): Deep camera dive inside the 6-poster 3D cinema ring & color petal bloom
 * - Act IV (66-86%): Isometric angled 3D rig framing the scroll-driven Vault timeline
 * - Act V (86-100%): Centered cosmic closing orbital crown behind the CTA
 */
export function PersistentCinemaWorld3D({
  mode,
  onModeChange,
  activeChapterLabel = "ACT I • 3D STAGE",
  scrollPercent = 0,
}: PersistentCinemaWorld3DProps) {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const [isPaused, setIsPaused] = React.useState(false);
  const [reducedMotion, setReducedMotion] = React.useState(false);
  const [webglFailed, setWebglFailed] = React.useState(false);

  const stateRef = React.useRef({
    mode,
    isPaused: false,
    reducedMotion: false,
    pointerX: 0,
    pointerY: 0,
    dragYaw: 0,
    dragPitch: 0,
    isDragging: false,
    lastX: 0,
    lastY: 0,
    targetScrollP: 0,
    smoothScrollP: 0,
    viewportW: 1440,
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
    const updateScroll = () => {
      const scrollable = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      stateRef.current.targetScrollP = clamp01((window.scrollY || 0) / scrollable);
    };
    const onPointerMoveWindow = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      stateRef.current.pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
      stateRef.current.pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
      if (stateRef.current.isDragging) {
        const dx = e.clientX - stateRef.current.lastX;
        const dy = e.clientY - stateRef.current.lastY;
        stateRef.current.lastX = e.clientX;
        stateRef.current.lastY = e.clientY;
        stateRef.current.dragYaw += dx * 0.008;
        stateRef.current.dragPitch += dy * 0.006;
      }
    };
    const onPointerUpWindow = () => {
      stateRef.current.isDragging = false;
    };

    updateScroll();
    window.addEventListener("scroll", updateScroll, { passive: true });
    window.addEventListener("pointermove", onPointerMoveWindow, { passive: true });
    window.addEventListener("pointerup", onPointerUpWindow, { passive: true });
    return () => {
      window.removeEventListener("scroll", updateScroll);
      window.removeEventListener("pointermove", onPointerMoveWindow);
      window.removeEventListener("pointerup", onPointerUpWindow);
    };
  }, []);

  React.useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        canvas,
        alpha: false,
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
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 70);
    camera.position.set(0, 0.15, 7.6);

    const nightColor = new THREE.Color(0x050509);
    const daylightColor = new THREE.Color(0xf4f6fa);
    const twilightColor = new THREE.Color(0x07070e);
    const currentBg = new THREE.Color(0x050509);
    renderer.setClearColor(currentBg, 1);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;

    // Cinematic Studio Lighting Rig
    const ambient = new THREE.AmbientLight(0xdbeafe, 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.8);
    keyLight.position.set(-4, 5, 6);
    scene.add(keyLight);

    const cyanRim = new THREE.PointLight(0x38bdf8, 18, 22, 1.4);
    cyanRim.position.set(4.5, 2.5, 3.5);
    scene.add(cyanRim);

    const violetRim = new THREE.PointLight(0xc084fc, 16, 22, 1.4);
    violetRim.position.set(-4.2, -2.5, 3.2);
    scene.add(violetRim);

    const emeraldRim = new THREE.PointLight(0x00d878, 12, 18, 1.5);
    emeraldRim.position.set(2.8, -3.5, -2.2);
    scene.add(emeraldRim);

    const masterGroup = new THREE.Group();
    scene.add(masterGroup);

    const disposables: Array<{ dispose: () => void }> = [];

    // 1. Central Iridescent Faceted Crystal Aperture Core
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

    const wireGeo = new THREE.IcosahedronGeometry(1.08, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    masterGroup.add(wireMesh);
    disposables.push(wireGeo, wireMat);

    // 2. Sculpted Glossy Chrome-Iridescent Torus-Knot Cinema Ribbon
    const knotGeo = new THREE.TorusKnotGeometry(1.5, 0.068, 220, 28, 2, 3);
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

    // 3. Concentric Precision White / Sapphire / Violet Aperture Gimbal Rings
    const ringColors = [0xffffff, 0x38bdf8, 0xc084fc];
    const gimbals: THREE.Mesh[] = [];
    ringColors.forEach((col, i) => {
      const rGeo = new THREE.TorusGeometry(2.15 + i * 0.3, 0.014, 16, 120);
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

    // 4. Organic Extruded 3D Bezier Color Petals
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
        opacity: 0.78,
        side: THREE.DoubleSide,
      });
      const pMesh = new THREE.Mesh(petalBaseGeo, pMat);
      petalGroup.add(pMesh);
      petals.push(pMesh);
      disposables.push(pMat);
    }

    // 5. Real Always-Lit 3D Floating Movie Poster Slabs (Zero pitch-black backfaces!)
    const posterGroup = new THREE.Group();
    masterGroup.add(posterGroup);
    const loader = new THREE.TextureLoader();
    const posterGeo = new THREE.PlaneGeometry(0.86, 1.29);
    const backGeo = new THREE.BoxGeometry(0.9, 1.33, 0.036);
    const backMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      metalness: 0.75,
      roughness: 0.25,
    });
    disposables.push(posterGeo, backGeo, backMat);

    const posterCards: THREE.Group[] = [];
    WEBGL_HERO_FILMS.forEach((film) => {
      const card = new THREE.Group();
      const frame = new THREE.Mesh(backGeo, backMat);
      card.add(frame);

      const frontMat = new THREE.MeshStandardMaterial({
        color: 0x334155,
        roughness: 0.3,
        metalness: 0.08,
        emissive: 0x1e293b,
        emissiveIntensity: 0.25,
      });
      disposables.push(frontMat);

      loader.load(film.poster, (tex) => {
        tex.colorSpace = THREE.SRGBColorSpace;
        frontMat.color.setHex(0xffffff);
        frontMat.map = tex;
        frontMat.emissive.setHex(0xffffff);
        frontMat.emissiveMap = tex;
        frontMat.emissiveIntensity = 0.72; // Self-illuminated cleanly from all orbit angles!
        frontMat.needsUpdate = true;
        disposables.push(tex);
      });

      const front = new THREE.Mesh(posterGeo, frontMat);
      front.position.z = 0.021;
      card.add(front);

      const backPoster = new THREE.Mesh(posterGeo, frontMat);
      backPoster.position.z = -0.021;
      backPoster.rotation.y = Math.PI;
      card.add(backPoster);

      posterGroup.add(card);
      posterCards.push(card);
    });

    // 6. Floating Volumetric Spatial Starfield Motes
    const starCount = 340;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const t = (i + 0.5) / starCount;
      const incl = Math.acos(1 - 2 * t);
      const azim = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 3.6 + (i % 8) * 0.52;
      starPositions[i * 3] = Math.sin(incl) * Math.cos(azim) * r;
      starPositions[i * 3 + 1] = Math.sin(incl) * Math.sin(azim) * r * 0.85;
      starPositions[i * 3 + 2] = Math.cos(incl) * r;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 0.036,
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
      stateRef.current.viewportW = w;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer?.setSize(w, h, false);
    };

    let rafId: number | null = null;
    let idleTime = 0;
    let last = performance.now();

    const renderScene = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      const s = stateRef.current;
      const activeMotion = !s.isPaused && !s.reducedMotion && document.visibilityState === "visible";
      if (activeMotion) {
        idleTime += dt;
      }

      // Silky 60fps lerp toward actual document scroll ratio (0..1)
      s.smoothScrollP += (s.targetScrollP - s.smoothScrollP) * (s.reducedMotion ? 1 : 0.12);
      const p = s.smoothScrollP;
      const isDesktop = s.viewportW >= 1024;

      // Polarity Color Choreography:
      // 0..0.13 Obsidian Night -> 0.16..0.29 Daylight Studio White -> 0.33..1.0 Cosmic Twilight
      const enterDaylight = smoothstep(0.12, 0.18, p);
      const exitDaylight = 1 - smoothstep(0.26, 0.32, p);
      const daylightAmount = clamp01(enterDaylight * exitDaylight);

      if (p < 0.36) {
        currentBg.copy(nightColor).lerp(daylightColor, daylightAmount);
      } else {
        currentBg.copy(twilightColor).lerp(daylightColor, daylightAmount);
      }
      renderer?.setClearColor(currentBg, 1);

      // Adjust key light & wire color seamlessly for Daylight vs Night contrast
      ambient.intensity = lerp(0.9, 1.75, daylightAmount);
      wireMat.color.setHex(daylightAmount > 0.5 ? 0x0f172a : 0xffffff);
      wireMat.opacity = lerp(0.22, 0.28, daylightAmount);
      starMat.color.setHex(daylightAmount > 0.5 ? 0x64748b : 0xf8fafc);
      starMat.opacity = lerp(0.65, 0.28, daylightAmount);

      // Continuous Spatial Sculpture Choreography keyed directly to Scroll P + Optional Override
      let targetX = 0;
      let targetY = 0;
      let targetCamZ = 7.4;
      let targetCamY = 0.15;
      let posterRadius = 2.6;
      let petalScale = 1.0;
      let knotScale = 0.95;

      if (isDesktop) {
        if (p < 0.19) {
          // Act I Hero: Sculpture framed majestically on the right
          const t = smoothstep(0, 0.19, p);
          targetX = lerp(1.95, -2.05, t);
          targetY = lerp(0.05, 0.15, t);
          targetCamZ = lerp(7.3, 6.8, t);
          posterRadius = lerp(2.55, 2.9, t);
          petalScale = lerp(0.95, 1.2, t);
        } else if (p < 0.38) {
          // Act II Daylight Whites: Sculpture floats on LEFT behind sticky white editorial cards
          const t = smoothstep(0.19, 0.38, p);
          targetX = lerp(-2.05, 0.0, t);
          targetY = lerp(0.15, -0.2, t);
          targetCamZ = lerp(6.8, 5.4, t);
          posterRadius = lerp(2.9, 3.25, t);
          petalScale = lerp(1.2, 1.35, t);
          knotScale = lerp(1.05, 1.25, t);
        } else if (p < 0.65) {
          // Act III Spectrum Dive: Camera zooms straight INSIDE the orbital poster carousel
          const t = smoothstep(0.38, 0.65, p);
          targetX = lerp(0.0, 1.15, t);
          targetY = lerp(-0.2, 0.2, t);
          targetCamZ = lerp(5.4, 7.1, t);
          targetCamY = lerp(0.15, 1.75, t);
          posterRadius = lerp(3.25, 2.7, t);
        } else if (p < 0.87) {
          // Act IV Vault Atelier: Isometric aerial 3D view centered behind obsidian stack
          const t = smoothstep(0.65, 0.87, p);
          targetX = lerp(1.15, 0.25, t);
          targetY = lerp(0.2, 0.0, t);
          targetCamZ = lerp(7.1, 7.4, t);
          targetCamY = lerp(1.75, 0.2, t);
          posterRadius = lerp(2.7, 2.5, t);
        } else {
          // Act V Grand Portal Finale: Centered cosmic crown surrounding closing CTA
          targetX = 0;
          targetY = 0.05;
          targetCamZ = 6.4;
          targetCamY = 0.2;
          posterRadius = 2.45;
          petalScale = 1.18;
        }
      } else {
        targetX = 0;
        targetY = p < 0.14 ? -1.95 : -0.4;
        targetCamZ = p < 0.14 ? 9.2 : 8.6;
        posterRadius = 2.05;
      }

      // Respect Hero manual pill overrides gently when active
      if (s.mode === "knot") {
        knotScale = 1.22;
        posterRadius += 0.3;
      } else if (s.mode === "petals") {
        knotScale = 0.68;
        petalScale = 1.45;
      }

      masterGroup.position.x = lerp(masterGroup.position.x, targetX, 0.08);
      masterGroup.position.y = lerp(masterGroup.position.y, targetY, 0.08);
      camera.position.z = lerp(camera.position.z, targetCamZ, 0.08);
      camera.position.y = lerp(camera.position.y, targetCamY, 0.08);
      camera.lookAt(0, 0, 0);

      knotMesh.scale.lerp(new THREE.Vector3(knotScale, knotScale, knotScale), 0.08);

      // Continuous full-page scroll drives 3 full 360-deg turns + idle rotation
      const scrollAngle = p * Math.PI * 5.2;
      masterGroup.rotation.y = idleTime * 0.2 + s.dragYaw + s.pointerX * 0.28 + scrollAngle;
      masterGroup.rotation.x = 0.14 + s.dragPitch + s.pointerY * 0.16 + Math.sin(p * Math.PI * 2) * 0.22;

      coreMesh.rotation.x = idleTime * 0.35 + scrollAngle * 0.6;
      coreMesh.rotation.y = -idleTime * 0.3 + scrollAngle * 0.4;
      wireMesh.rotation.copy(coreMesh.rotation);
      knotMesh.rotation.z = idleTime * 0.16 + p * Math.PI * 2.5;

      gimbals.forEach((g, idx) => {
        g.rotation.x = 0.45 * (idx + 1) + idleTime * (0.14 + idx * 0.05) + scrollAngle * 0.25;
        g.rotation.y = 0.35 * idx + idleTime * 0.1 - scrollAngle * 0.18;
      });

      // Petals bloom dynamically along scroll depth
      petals.forEach((pm, i) => {
        const a = (i / petals.length) * Math.PI * 2 + scrollAngle * 0.35;
        const r = (1.85 + Math.sin(p * Math.PI * 3 + i) * 0.45) * petalScale;
        pm.position.set(
          Math.cos(a) * r,
          Math.sin(a * 2 + p * 6) * 0.72,
          Math.sin(a) * r
        );
        pm.scale.setScalar(petalScale);
        pm.lookAt(0, 0, 0);
        pm.rotateZ(0.5 + scrollAngle * 0.15);
      });

      // Orbiting 3D Movie Posters sweep gracefully with scroll
      posterCards.forEach((card, idx) => {
        const angle = (idx / posterCards.length) * Math.PI * 2 + idleTime * 0.11 + scrollAngle * 0.42;
        card.position.set(
          Math.cos(angle) * posterRadius,
          Math.sin(angle * 2 + idleTime * 0.4 + p * 4) * 0.45,
          Math.sin(angle) * posterRadius
        );
        card.lookAt(0, card.position.y * 0.2, 0);
        card.rotateY(Math.PI);
      });

      renderer?.render(scene, camera);
    };

    const tick = (now: number) => {
      renderScene(now);
      const s = stateRef.current;
      if (!s.isPaused && !s.reducedMotion) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        rafId = null;
      }
    };

    const syncLoop = () => {
      const s = stateRef.current;
      if (!s.isPaused && !s.reducedMotion) {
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

    const onScrollRender = () => {
      if (stateRef.current.isPaused || stateRef.current.reducedMotion) {
        renderScene(performance.now());
      }
    };
    window.addEventListener("scroll", onScrollRender, { passive: true });

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("scroll", onScrollRender);
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, [isPaused, reducedMotion]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    stateRef.current.isDragging = true;
    stateRef.current.lastX = e.clientX;
    stateRef.current.lastY = e.clientY;
  };

  const [footerLift, setFooterLift] = React.useState(0);
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    let raf = 0;
    const syncLift = () => {
      raf = 0;
      const footer = document.querySelector("footer");
      if (!footer) return;
      const rect = footer.getBoundingClientRect();
      const overlap = Math.max(0, Math.round(window.innerHeight - rect.top + 8));
      setFooterLift((prev) => (prev === overlap ? prev : overlap));
    };
    const onScrollOrResize = () => {
      if (!raf) raf = window.requestAnimationFrame(syncLift);
    };
    syncLift();
    window.addEventListener("scroll", onScrollOrResize, { passive: true });
    window.addEventListener("resize", onScrollOrResize);
    return () => {
      window.removeEventListener("scroll", onScrollOrResize);
      window.removeEventListener("resize", onScrollOrResize);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <>
      {/* Fixed Full-Viewport Three.js WebGL Canvas Layer spanning ALL 5 Acts */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
        aria-hidden="true"
      >
        {webglFailed ? (
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_65%_45%,rgba(56,189,248,0.22),rgba(192,132,252,0.16)_45%,#050509_80%)]" />
        ) : (
          <canvas ref={canvasRef} className="block w-full h-full" />
        )}
      </div>

      {/* Persistent Single-Row Bottom-Right 3D Control Dock (lifts cleanly above footer) */}
      <div
        style={{ bottom: `calc(1rem + env(safe-area-inset-bottom, 0px) + ${footerLift}px)` }}
        className="fixed right-3 sm:right-6 z-30 flex flex-nowrap items-center justify-end gap-1.5 sm:gap-2 max-w-[calc(100vw-1.5rem)] overflow-x-auto no-scrollbar transition-[bottom] duration-75"
      >
        <span className="hidden md:inline-flex shrink-0 items-center gap-2 px-3 py-1.5 rounded-full bg-[#090B12]/90 backdrop-blur-xl text-[10px] font-mono uppercase tracking-[0.18em] text-white/90 shadow-lg">
          <span className="w-1.5 h-1.5 rounded-full bg-[#00D878]" />
          <span>{activeChapterLabel}</span>
          <span className="text-white/55 tabular-nums">{String(scrollPercent).padStart(2, "0")}%</span>
        </span>

        <div className="inline-flex shrink-0 items-center p-1 rounded-full bg-[#090B12]/95 border border-white/15 backdrop-blur-xl shadow-lg">
          {(
            [
              { id: "auto", label: "Auto" },
              { id: "helix", label: "Helix" },
              { id: "knot", label: "Ribbon" },
              { id: "petals", label: "Petals" },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onModeChange(opt.id)}
              title={opt.id === "auto" ? "Auto Scroll 3D" : opt.id === "helix" ? "Poster Helix" : opt.label}
              className={`px-2.5 sm:px-3 py-1 rounded-full text-[10px] sm:text-[11px] font-medium transition cursor-pointer whitespace-nowrap ${
                mode === opt.id
                  ? "bg-white text-[#090D16] font-bold shadow-sm"
                  : "text-white/85 hover:text-white"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        <span className="hidden lg:inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#090B12]/90 backdrop-blur-xl text-[11px] font-medium text-white/85 shadow-lg">
          <Rotate3D className="w-3.5 h-3.5 text-sky-400" />
          <span>Scroll &amp; Move</span>
        </span>

        {!reducedMotion && !webglFailed && (
          <button
            type="button"
            onClick={() => setIsPaused((p) => !p)}
            aria-label={isPaused ? "Play 3D sculpture animation" : "Pause 3D sculpture animation"}
            className="inline-flex shrink-0 items-center gap-1.5 min-h-[34px] px-2.5 sm:px-3 py-1 rounded-full bg-white/95 hover:bg-white text-[#090D16] text-[10px] sm:text-[11px] font-bold shadow-lg transition cursor-pointer whitespace-nowrap"
          >
            {isPaused ? (
              <>
                <Play className="w-3 h-3 fill-current" />
                <span className="hidden sm:inline">Play 3D</span>
              </>
            ) : (
              <>
                <Pause className="w-3 h-3 fill-current" />
                <span className="hidden sm:inline">Pause 3D</span>
              </>
            )}
          </button>
        )}
      </div>
    </>
  );
}
