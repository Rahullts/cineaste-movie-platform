import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      screens: {
        "3xl": "1920px",
      },
      colors: {
        background: "rgb(var(--background-rgb) / <alpha-value>)",
        surface: "rgb(var(--surface-rgb) / <alpha-value>)",
        elevated: "rgb(var(--elevated-rgb) / <alpha-value>)",
        interactive: "rgb(var(--interactive-rgb) / <alpha-value>)",
        divider: "var(--divider)",
        "text-secondary": "var(--text-secondary)",
        card: {
          DEFAULT: "rgb(var(--card-rgb) / <alpha-value>)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT: "rgb(var(--popover-rgb) / <alpha-value>)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT: "rgb(var(--primary-rgb) / <alpha-value>)",
          foreground: "var(--primary-foreground)",
          hover: "var(--primary-hover)",
          glow: "var(--primary-glow)",
        },
        secondary: {
          DEFAULT: "rgb(var(--secondary-rgb) / <alpha-value>)",
          foreground: "var(--secondary-foreground)",
          hover: "var(--secondary-hover)",
        },
        muted: {
          DEFAULT: "rgb(var(--muted-rgb) / <alpha-value>)",
          foreground: "rgb(var(--muted-foreground-rgb) / <alpha-value>)",
        },
        accent: {
          DEFAULT: "rgb(var(--accent-rgb) / <alpha-value>)",
          foreground: "var(--accent-foreground)",
        },
        brand: {
          DEFAULT: "rgb(var(--brand-accent-rgb) / <alpha-value>)",
          hover: "var(--brand-accent-hover)",
          foreground: "var(--brand-accent-foreground)",
        },
        destructive: {
          DEFAULT: "#E53935",
          foreground: "#FFFFFF",
        },
        gold: {
          DEFAULT: "var(--gold)",
          foreground: "#000000",
          muted: "rgba(251, 191, 36, 0.15)",
        },
        border: "rgb(var(--border-rgb) / <alpha-value>)",
        input: "var(--input)",
        ring: "rgb(var(--ring-rgb) / <alpha-value>)",
        foreground: "rgb(var(--foreground-rgb) / <alpha-value>)",
        sidebar: {
          DEFAULT: "var(--sidebar)",
          foreground: "var(--sidebar-foreground)",
          muted: "var(--sidebar-muted)",
          border: "var(--sidebar-border)",
          active: "var(--sidebar-active)",
          hover: "var(--sidebar-hover)",
        },
      },
      borderRadius: {
        DEFAULT: "0.85rem",
        lg: "0.85rem",
        md: "0.65rem",
        sm: "0.45rem",
        xl: "1rem",
        "2xl": "1.25rem",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "ui-sans-serif", "system-ui", "sans-serif"],
        heading: ["var(--font-sora)", "ui-sans-serif", "system-ui", "sans-serif"],
        display: ["var(--font-sora)", "ui-sans-serif", "system-ui", "sans-serif"],
        brand: ["var(--font-brand)", "var(--font-sora)", "ui-sans-serif", "sans-serif"],
        cinematic: ["var(--font-cinzel)", "Georgia", "Cambria", "Times New Roman", "serif"],
        serif: ["var(--font-cinzel)", "Georgia", "Cambria", "Times New Roman", "serif"],
        editorial: ["var(--font-editorial)", "Georgia", "Cambria", "Times New Roman", "serif"],
        mono: [
          "ui-monospace",
          "SFMono-Regular",
          "Menlo",
          "Monaco",
          "Consolas",
          "monospace",
        ],
      },
      boxShadow: {
        cinema: "0 10px 30px -10px rgba(0, 0, 0, 0.7)",
        emerald: "0 0 25px -5px rgba(0, 214, 100, 0.3)",
        card: "0 4px 20px 0 rgba(0, 0, 0, 0.4)",
      },
      keyframes: {
        fadeIn: {
          from: { opacity: "0", transform: "scale(0.98)" },
          to: { opacity: "1", transform: "scale(1)" },
        },
        slideDown: {
          from: { opacity: "0", transform: "translateY(-8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        fadeIn: "fadeIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
        slideDown: "slideDown 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
