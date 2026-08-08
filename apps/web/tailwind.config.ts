import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

const config: Config = {
  darkMode: ["class"],
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    container: { center: true, padding: "1.5rem" },
    extend: {
      fontFamily: {
        sans: ["var(--font-body)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Georgia", "serif"],
        kufi: ["var(--font-kufi)", "var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
      },
      colors: {
        /**
         * Dukkanify brand.
         *
         * The palette is a majlis interior after dark, not a desert at sunset:
         * a deep resinous green ground, limewash plaster for anything that
         * behaves like paper, pistachio for quiet emphasis, and saffron
         * reserved for the one thing on a screen you are meant to press.
         *
         * The names are stable on purpose. Every surface in the app —
         * dashboard, builder, panels, buttons — is already painted through
         * these three tokens, so re-tuning their values repaints the product
         * without touching a single component. `gold` is now a burnt saffron
         * rather than a metallic; it stays in the gold family and stays true
         * to its usage, which is "the accent".
         */
        sand: "#F2EDE3",
        oud: "#0C3A33",
        gold: "#E0913B",
        /** Quiet emphasis on dark ground — labels, rules, secondary type. */
        pistachio: "#BFCBA0",
        /** Deeper than the ground, for wells and insets. */
        ink: "#071A17",
        // shadcn/ui tokens (driven by CSS variables in globals.css).
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
    },
  },
  plugins: [tailwindcssAnimate],
};

export default config;
