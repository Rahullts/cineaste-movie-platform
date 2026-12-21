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
  /** Optional Daylight Light Mode override so monochrome white stays crisp dark ink on light paper */
  lightHex?: string;
  lightHover?: string;
  lightFg?: string;
}

/**
 * Editorial Cinema UI Modes
 * Default is pure MUBI / Criterion monochrome (posters supply 100% of the color).
 * Optional accents stay muted and restrained — zero neon green, zero loud orange takeover.
 */
export const ACCENT_PALETTES: AccentPaletteDef[] = [
  {
    id: "mubi_ivory",
    name: "Monochrome Ivory",
    category: "solid",
    hex: "#F2F4F7",
    hover: "#FFFFFF",
    glow: "rgba(242, 244, 247, 0.14)",
    fg: "#111316",
    lightHex: "#14171A",
    lightHover: "#262B31",
    lightFg: "#FFFFFF",
  },
  {
    id: "silver_nitrate",
    name: "Silver Nitrate",
    category: "solid",
    hex: "#CBD5E1",
    hover: "#E2E8F0",
    glow: "rgba(203, 213, 225, 0.16)",
    fg: "#0F172A",
    lightHex: "#334155",
    lightHover: "#1E293B",
    lightFg: "#FFFFFF",
  },
  {
    id: "letterboxd_sky",
    name: "Slate Sky",
    category: "solid",
    hex: "#60A5FA",
    hover: "#93C5FD",
    glow: "rgba(96, 165, 250, 0.18)",
    fg: "#0B111A",
    lightHex: "#1D4ED8",
    lightHover: "#1E40AF",
    lightFg: "#FFFFFF",
  },
  {
    id: "studio_cobalt",
    name: "Indigo Dusk",
    category: "solid",
    hex: "#818CF8",
    hover: "#A5B4FC",
    glow: "rgba(129, 140, 248, 0.18)",
    fg: "#0B0F1A",
    lightHex: "#4338CA",
    lightHover: "#3730A3",
    lightFg: "#FFFFFF",
  },
  {
    id: "filmhouse_rose",
    name: "Filmhouse Crimson",
    category: "solid",
    hex: "#E11D48",
    hover: "#F43F5E",
    glow: "rgba(225, 29, 72, 0.20)",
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
  const r = parseInt(clean.slice(0, 2), 16) || 242;
  const g = parseInt(clean.slice(2, 4), 16) || 244;
  const b = parseInt(clean.slice(4, 6), 16) || 247;
  return `${r} ${g} ${b}`;
}
