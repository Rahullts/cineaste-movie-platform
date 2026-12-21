export interface AccentPaletteDef {
  id: string;
  name: string;
  category: "solid" | "earth_pink" | "gradient";
  hex: string;
  secondaryHex?: string;
  gradient?: string;
  hover: string;
  glow: string;
  /** High-contrast foreground paired against this accent (>= 4.5:1 WCAG AA) */
  fg: string;
}

/**
 * Curated Real-Cinema Accent Suite
 * Inspired by IMDb, Letterboxd, JustWatch, MUBI & Criterion — zero neon green or loud gradients.
 */
export const ACCENT_PALETTES: AccentPaletteDef[] = [
  {
    id: "cinema_gold",
    name: "Cinema Gold",
    category: "solid",
    hex: "#E5B94C",
    hover: "#F0C65A",
    glow: "rgba(229, 185, 76, 0.24)",
    fg: "#14181C",
  },
  {
    id: "letterboxd_sky",
    name: "Letterboxd Sky",
    category: "solid",
    hex: "#40BCF4",
    hover: "#5BC7F7",
    glow: "rgba(64, 188, 244, 0.24)",
    fg: "#0B1117",
  },
  {
    id: "mubi_ivory",
    name: "MUBI Ivory",
    category: "solid",
    hex: "#E5E7EB",
    hover: "#FFFFFF",
    glow: "rgba(229, 231, 235, 0.20)",
    fg: "#14181C",
  },
  {
    id: "criterion_amber",
    name: "Projector Amber",
    category: "solid",
    hex: "#F59E0B",
    hover: "#FBBF24",
    glow: "rgba(245, 158, 11, 0.24)",
    fg: "#14181C",
  },
  {
    id: "festival_crimson",
    name: "Festival Crimson",
    category: "solid",
    hex: "#E11D48",
    hover: "#F43F5E",
    glow: "rgba(225, 29, 72, 0.24)",
    fg: "#FFFFFF",
  },
  {
    id: "studio_cobalt",
    name: "Studio Cobalt",
    category: "solid",
    hex: "#6366F1",
    hover: "#818CF8",
    glow: "rgba(99, 102, 241, 0.24)",
    fg: "#FFFFFF",
  },
];

export const ACCENT_PALETTE_MAP: Record<string, AccentPaletteDef> = Object.fromEntries(
  ACCENT_PALETTES.map((p) => [p.id, p])
);

export function hexToRgbChannels(hex: string): string {
  const clean = hex.replace("#", "").trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return `${r} ${g} ${b}`;
  }
  const r = parseInt(clean.slice(0, 2), 16) || 229;
  const g = parseInt(clean.slice(2, 4), 16) || 185;
  const b = parseInt(clean.slice(4, 6), 16) || 76;
  return `${r} ${g} ${b}`;
}
