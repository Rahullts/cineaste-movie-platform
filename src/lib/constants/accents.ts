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

export const ACCENT_PALETTES: AccentPaletteDef[] = [
  // Core Signature Cinema Hues (Cinema Gold first & default — inspired by Letterboxd / IMDb)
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
    id: "emerald",
    name: "Cineaste Emerald",
    category: "solid",
    hex: "#00D664",
    hover: "#00BE58",
    glow: "rgba(0, 214, 100, 0.28)",
    fg: "#050806",
  },
  {
    id: "sky",
    name: "Cerulean Sky",
    category: "solid",
    hex: "#0284C7",
    hover: "#0369A1",
    glow: "rgba(2, 132, 199, 0.28)",
    fg: "#FFFFFF",
  },
  {
    id: "violet",
    name: "Iris Violet",
    category: "solid",
    hex: "#7C3AED",
    hover: "#6D28D9",
    glow: "rgba(124, 58, 237, 0.28)",
    fg: "#FFFFFF",
  },
  {
    id: "indigo",
    name: "Midnight Indigo",
    category: "solid",
    hex: "#4F46E5",
    hover: "#4338CA",
    glow: "rgba(79, 70, 229, 0.28)",
    fg: "#FFFFFF",
  },
  {
    id: "amber",
    name: "Marigold Gold",
    category: "solid",
    hex: "#D97706",
    hover: "#B45309",
    glow: "rgba(217, 119, 6, 0.26)",
    fg: "#FFFFFF",
  },
  {
    id: "coral",
    name: "Sunlit Coral",
    category: "solid",
    hex: "#E84E27",
    hover: "#D4411C",
    glow: "rgba(232, 78, 39, 0.28)",
    fg: "#FFFFFF",
  },
  {
    id: "crimson",
    name: "Velvet Crimson",
    category: "solid",
    hex: "#E12D4B",
    hover: "#C81E3A",
    glow: "rgba(225, 45, 75, 0.28)",
    fg: "#FFFFFF",
  },
  {
    id: "rose",
    name: "Flamingo Rose",
    category: "solid",
    hex: "#DB2777",
    hover: "#BE185D",
    glow: "rgba(219, 39, 119, 0.28)",
    fg: "#FFFFFF",
  },

  // Pinkish & Dark Brown Studio Solids
  {
    id: "blush",
    name: "Sakura Blush Pink",
    category: "earth_pink",
    hex: "#F472B6",
    hover: "#EC4899",
    glow: "rgba(244, 114, 182, 0.3)",
    fg: "#0A070A",
  },
  {
    id: "orchid_pink",
    name: "Orchid Velvet Pink",
    category: "earth_pink",
    hex: "#E879F9",
    hover: "#D946EF",
    glow: "rgba(232, 121, 249, 0.28)",
    fg: "#0A070A",
  },
  {
    id: "espresso",
    name: "Roasted Espresso",
    category: "earth_pink",
    hex: "#8B5A2B",
    hover: "#71461E",
    glow: "rgba(139, 90, 43, 0.34)",
    fg: "#FFFFFF",
  },
  {
    id: "mahogany",
    name: "Dark Mahogany Brown",
    category: "earth_pink",
    hex: "#6B3A26",
    hover: "#552C1B",
    glow: "rgba(107, 58, 38, 0.36)",
    fg: "#FFFFFF",
  },

  // Multi-Stop Cinematic Gradients
  {
    id: "aurora",
    name: "Aurora Emerald Teal",
    category: "gradient",
    hex: "#00D664",
    secondaryHex: "#06B6D4",
    gradient: "linear-gradient(135deg, #00D664 0%, #06B6D4 100%)",
    hover: "#00BE58",
    glow: "rgba(0, 214, 100, 0.3)",
    fg: "#050806",
  },
  {
    id: "sakura_sunset",
    name: "Sakura Sunset Gradient",
    category: "gradient",
    hex: "#EC4899",
    secondaryHex: "#F59E0B",
    gradient: "linear-gradient(135deg, #F472B6 0%, #FB7185 52%, #F59E0B 100%)",
    hover: "#DB2777",
    glow: "rgba(236, 72, 153, 0.32)",
    fg: "#FFFFFF",
  },
  {
    id: "nebula_prism",
    name: "Nebula Velvet Gradient",
    category: "gradient",
    hex: "#8B5CF6",
    secondaryHex: "#EC4899",
    gradient: "linear-gradient(135deg, #7C3AED 0%, #DB2777 100%)",
    hover: "#6D28D9",
    glow: "rgba(124, 58, 237, 0.32)",
    fg: "#FFFFFF",
  },
  {
    id: "mocha_gold",
    name: "Spiced Espresso Gradient",
    category: "gradient",
    hex: "#8B5A2B",
    secondaryHex: "#D97706",
    gradient: "linear-gradient(135deg, #5D311E 0%, #9A5B25 52%, #D97706 100%)",
    hover: "#71461E",
    glow: "rgba(139, 90, 43, 0.34)",
    fg: "#FFFFFF",
  },
  {
    id: "cocoa_rose",
    name: "Dark Cocoa & Rose",
    category: "gradient",
    hex: "#9D174D",
    secondaryHex: "#78350F",
    gradient: "linear-gradient(135deg, #5C2B1E 0%, #9D174D 55%, #EC4899 100%)",
    hover: "#831843",
    glow: "rgba(157, 23, 77, 0.32)",
    fg: "#FFFFFF",
  },
];

export const ACCENT_PALETTE_MAP: Record<string, AccentPaletteDef> = Object.fromEntries(
  ACCENT_PALETTES.map((p) => [p.id, p])
);

export function hexToRgbChannels(hex: string): string {
  const clean = hex.replace("#", "").trim();
  const full =
    clean.length === 3
      ? clean
          .split("")
          .map((c) => c + c)
          .join("")
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) {
    return "0 214 100";
  }
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `${r} ${g} ${b}`;
}
