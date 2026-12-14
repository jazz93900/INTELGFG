/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        midnight: {
          950: "#050816",
          900: "#090E26",
          800: "#10193E",
          700: "#182459",
        },
        arcane: {
          violet: "#7C3AED",
          purple: "#9333EA",
          cyan: "#22D3EE",
          gold: "#F59E0B",
          amber: "#FDE68A",
        },
      },
      fontFamily: {
        display: ['"Cinzel"', "Georgia", "serif"],
        sans: ['"Inter"', "system-ui", "sans-serif"],
        mono: ['"JetBrains Mono"', "monospace"],
      },
      boxShadow: {
        "arcane-cyan": "0 0 24px rgba(34, 211, 238, 0.35)",
        "arcane-violet": "0 0 28px rgba(124, 58, 237, 0.4)",
        "arcane-gold": "0 0 24px rgba(245, 158, 11, 0.4)",
      },
    },
  },
  plugins: [],
};
