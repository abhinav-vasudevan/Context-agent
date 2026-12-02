/** @type {import('tailwindcss').Config} */
// Card Catalog palette. Hex values (not CSS variables) so Tailwind can apply
// opacity modifiers like `bg-brass/80`; src/index.css mirrors them as
// CSS variables for hand-written CSS. Keep the two in sync.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        rail: "#0f0c0a",
        bg: "#15110e",
        panel: "#1b1612",
        raised: "#231c16",
        hover: "#2a221b",
        line: "#2f261e",
        "line-2": "#3e3228",
        ink: { DEFAULT: "#ece3d0", 2: "#bcae95", 3: "#8b7c6b", 4: "#6a5d50" },
        brass: { DEFAULT: "#c49a52", 2: "#d8b06a", ink: "#1a140d", tint: "rgba(196,154,82,0.14)" },
        danger: { DEFAULT: "#d9544a", tint: "rgba(217,84,74,0.13)" },
        ok: { DEFAULT: "#84b072", tint: "rgba(132,176,114,0.13)" },
        warn: "#dcaa46",
        info: "#86a6d8",
        card: { DEFAULT: "#ede4cf", ink: "#2a231b", rule: "#c8372d" },
        call: "#36598f",
      },
      fontFamily: {
        sans: ["Schibsted Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Red Hat Mono", "ui-monospace", "monospace"],
      },
      fontSize: { "2xs": ["10.5px", "14px"], xs: ["11.5px", "16px"], sm: ["12.5px", "18px"], base: ["13px", "20px"] },
    },
  },
  plugins: [],
};
