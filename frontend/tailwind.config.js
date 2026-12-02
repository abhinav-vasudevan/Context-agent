/** @type {import('tailwindcss').Config} */
// Card Catalog palette as "R G B" channel variables (src/index.css) so the
// light and dark themes swap at runtime and opacity modifiers still work.
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        rail: { DEFAULT: "rgb(var(--c-rail) / <alpha-value>)", ink: "rgb(var(--c-rail-ink) / <alpha-value>)", "ink-2": "rgb(var(--c-rail-ink-2) / <alpha-value>)", accent: "rgb(var(--c-rail-accent) / <alpha-value>)" },
        titlebar: "rgb(var(--c-titlebar) / <alpha-value>)",
        bg: "rgb(var(--c-bg) / <alpha-value>)", panel: "rgb(var(--c-panel) / <alpha-value>)", raised: "rgb(var(--c-raised) / <alpha-value>)", hover: "rgb(var(--c-hover) / <alpha-value>)",
        line: "rgb(var(--c-line) / <alpha-value>)", "line-2": "rgb(var(--c-line-2) / <alpha-value>)",
        ink: { DEFAULT: "rgb(var(--c-text) / <alpha-value>)", 2: "rgb(var(--c-text-2) / <alpha-value>)", 3: "rgb(var(--c-text-3) / <alpha-value>)", 4: "rgb(var(--c-text-4) / <alpha-value>)" },
        brass: { DEFAULT: "rgb(var(--c-brass) / <alpha-value>)", 2: "rgb(var(--c-brass-2) / <alpha-value>)", ink: "rgb(var(--c-brass-ink) / <alpha-value>)", tint: "rgb(var(--c-brass) / 0.14)" },
        danger: { DEFAULT: "rgb(var(--c-red) / <alpha-value>)", tint: "rgb(var(--c-red) / 0.12)", soft: "rgb(var(--c-red-soft) / <alpha-value>)" },
        ok: { DEFAULT: "rgb(var(--c-green) / <alpha-value>)", tint: "rgb(var(--c-green) / 0.12)" },
        warn: "rgb(var(--c-amber) / <alpha-value>)",
        info: { DEFAULT: "rgb(var(--c-blue) / <alpha-value>)", tint: "rgb(var(--c-blue) / 0.12)" },
        card: { DEFAULT: "rgb(var(--c-card) / <alpha-value>)", ink: "rgb(var(--c-card-ink) / <alpha-value>)", soft: "rgb(var(--c-card-soft) / <alpha-value>)", rule: "rgb(var(--c-card-rule) / <alpha-value>)" },
        call: "rgb(var(--c-call) / <alpha-value>)",
      },
      fontFamily: {
        sans: ["Schibsted Grotesk", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Red Hat Mono", "ui-monospace", "monospace"],
      },
      fontSize: { "2xs": ["12px", "16px"], xs: ["13px", "18px"], sm: ["14px", "20px"], base: ["14.5px", "22px"] },
    },
  },
  plugins: [],
};
