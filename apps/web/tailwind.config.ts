import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
      },
      colors: {
        // Dukkanify brand — desert gold + ink, an Emirati-luxury palette.
        sand: "#FBF7F0",
        oud: "#14110F",
        gold: "#C8A24B",
      },
    },
  },
  plugins: [],
};

export default config;
