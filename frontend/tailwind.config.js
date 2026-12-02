/** @type {import('tailwindcss').Config} */
// Drawing Set palette as "R G B" channel variables (src/index.css) so the
// light and dark themes swap at runtime and opacity modifiers still work.
// `brass` is kept as an alias of violet (the selection colour) for the IDE.
const ch = (v) => `rgb(var(--c-${v}) / <alpha-value>)`;
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        titlebar: ch("titlebar"),
        paper: { DEFAULT: ch("paper"), 2: ch("paper-2") },
        bg: ch("bg"), panel: ch("panel"), raised: ch("raised"), hover: ch("hover"),
        line: ch("line"), "line-2": ch("line-2"),
        ink: { DEFAULT: ch("text"), 2: ch("text-2"), 3: ch("text-3"), 4: ch("text-4") },
        violet: { DEFAULT: ch("violet"), 2: ch("violet-2"), ink: ch("violet-ink"), tint: "rgb(var(--c-violet) / 0.1)" },
        brass: { DEFAULT: ch("violet"), 2: ch("violet-2"), ink: ch("violet-ink"), tint: "rgb(var(--c-violet) / 0.1)" },
        lime: { DEFAULT: ch("lime"), ink: ch("lime-ink") },
        danger: { DEFAULT: ch("red"), tint: "rgb(var(--c-red) / 0.1)", soft: ch("red-soft") },
        ok: { DEFAULT: ch("green"), tint: "rgb(var(--c-green) / 0.1)" },
        warn: ch("amber"),
        info: { DEFAULT: ch("blue"), tint: "rgb(var(--c-blue) / 0.1)" },
        call: ch("violet"),
      },
      fontFamily: {
        sans: ["Archivo Variable", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono Variable", "ui-monospace", "Consolas", "monospace"],
      },
      fontSize: { "2xs": ["12px", "16px"], xs: ["13px", "18px"], sm: ["14px", "20px"], base: ["15px", "23px"] },
      transitionTimingFunction: { out: "cubic-bezier(.16,1,.3,1)", damped: "cubic-bezier(.22,1,.36,1)" },
    },
  },
  plugins: [],
};
