---
name: Context Agent
description: An autonomous coding agent, drawn like an architect's drawing set — the whole plan at small scale, one exact detail at full scale.
colors:
  paper: "#f4f4f0"
  paper-2: "#ecece6"
  bg: "#fbfbf9"
  panel: "#f4f4f0"
  raised: "#ecece6"
  hover: "#e5e5de"
  line: "#dadad3"
  line-2: "#c1c1b9"
  ink: "#111318"
  ink-2: "#383c45"
  ink-3: "#585d67"
  ink-4: "#6e727b"
  violet: "#5b3cf0"
  violet-2: "#482ad6"
  violet-ink: "#ffffff"
  lime: "#c5f03d"
  lime-ink: "#1a2600"
  redline: "#de4226"
  redline-soft: "#ac2e18"
  ok: "#36780c"
  warn: "#966000"
  info: "#2254d6"
  dark-paper: "#131419"
  dark-bg: "#16171c"
  dark-raised: "#1f2128"
  dark-line: "#2c2e37"
  dark-ink: "#ecebe6"
  dark-violet: "#9d8aff"
  dark-redline: "#ff785c"
typography:
  display:
    fontFamily: "Archivo Variable (wdth 118), Segoe UI, system-ui, sans-serif"
    fontSize: "clamp(2.5rem, 4.9vw, 4.4rem)"
    fontWeight: 640
    lineHeight: 0.96
    letterSpacing: "-0.035em"
  section:
    fontFamily: "Archivo Variable (wdth 118)"
    fontSize: "clamp(2.1rem, 3.4vw, 3.3rem)"
    fontWeight: 640
    lineHeight: 1
    letterSpacing: "-0.035em"
  wide:
    fontFamily: "Archivo Variable (wdth 112)"
    fontSize: "15px-19px"
    fontWeight: 600
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Archivo Variable"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.6
  body-sm:
    fontFamily: "Archivo Variable"
    fontSize: "14px"
    fontWeight: 400
  caption:
    fontFamily: "Archivo Variable"
    fontSize: "12px-13px"
    fontWeight: 400
  code:
    fontFamily: "JetBrains Mono Variable, ui-monospace, Consolas, monospace"
    fontSize: "13px-14px"
    fontWeight: 400
    lineHeight: "22px"
rounded:
  swatch: "1px"
  badge: "3px"
  control: "4px"
  button: "5px"
  sheet: "6px"
  dialog: "8px"
spacing:
  title-bar: "48px"
  rail: "56px"
  status-bar: "28px"
  content-max: "1440px"
  gutter: "32px"
components:
  button-primary:
    backgroundColor: "{colors.violet}"
    textColor: "{colors.violet-ink}"
    rounded: "{rounded.button}"
    height: "44px-48px on pages, 28px-32px in the IDE"
  button-ink:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.button}"
  button-secondary:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    border: "1px {colors.line-2}"
    rounded: "{rounded.button}"
  sheet:
    backgroundColor: "{colors.bg}"
    border: "1px {colors.line}"
    rounded: "{rounded.sheet}"
    shadow: "--shadow-sheet"
  field:
    backgroundColor: "{colors.bg}"
    border: "1px {colors.line-2}"
    rounded: "{rounded.control}"
    focus: "2px {colors.violet} ring"
---

# Context Agent — the Drawing Set

## The idea

A real codebase is too big for any model to read at once. Context Agent keeps the whole project in its Project Brain and gives each step only the slice it needs. The visual world draws exactly that, the way an architect's drawing set does: **the whole plan at small scale, and one exact detail at full scale.**

- **Drafting paper and ink** are the base: a warm off-white sheet (`paper #f4f4f0`), near-black ink (`#111318`), hairline rules, and a faint 32px drafting grid on large surfaces.
- **Violet is the selection window.** It means one thing everywhere: what the model can see, the agent, focus and the primary action. The landing story's dashed violet frame, the Context Tray's dashed file strip, the active rail item, the primary button and focus rings are all the same violet.
- **Lime means written and passing.** It is used sparingly: status swatches, files that passed their checks, the square in the logo.
- **Redline means a problem.** Failed checks, errors, destructive actions.

No other accent colours. No gradients, no glow, and no emoji. Depth comes from a low offset shadow on sheets (`--shadow-sheet`), never from blur halos.

## Themes

Light (drafting paper) is the default; dark is the "night sheet" (`#131419` paper, `#ecebe6` ink, violet lifted to `#9d8aff`). All colours are RGB channel variables `--c-*` in `frontend/src/index.css`, under `:root` and `:root[data-theme="dark"]`. Tailwind consumes them as `rgb(var(--c-x) / <alpha-value>)`, so opacity modifiers work in both themes. `brass` remains as a legacy alias of violet for older IDE class names.

Scrims and overlays use a fixed dark `rgb(10 11 15 / .42)`, never `ink/…`, because ink turns light in dark mode.

## Typography

- **Archivo Variable** with its width axis. Display headings use `.font-display` (wdth 118, weight 640, tracking −0.035em) at very large sizes and tight leading. Product names, panel titles and the wordmark use `.font-wide` (wdth 112).
- **JetBrains Mono Variable** for code, paths, model names, token counts and call numbers (`A-01`).
- Body text is 15px, with 14px in dense IDE chrome and 12–13px captions. Nothing smaller than 12px.
- Fonts are bundled through `@fontsource-variable/*` and imported in `main.jsx`.

## Shape

Corners are near-square, as on a drawing: 1px for swatches, 3px for badges, 4px for controls, 5px for buttons, 6px for sheets and 8px for dialogs. Status is a small filled square (`.swatch`), not a pill or a dot. A `.sheet` (white panel, hairline border, low shadow) is the one container; never nest sheets inside sheets.

## Surfaces

### Home (Persuade)

A scroll-pinned story, about 620vh, in five chapters:

1. More code than a model can read.
2. Mapped from the code itself.
3. Each step reads only what it needs.
4. Written, run and checked.
5. Small project? It reads everything.

On the right is a 3D massing model of a codebase, built with React Three Fiber: one block per file, grouped by folder, with block height showing file length. Scroll draws in the import arcs, then lifts the linked files into a full-scale "detail" inside the violet window. Those files are written and checked, turning lime (one turns redline first, then is fixed). Finally the window settles over a small project that fits whole.

Supporting pieces:

- A drawing title block (bottom right) captions each sheet, `00/05` to `05/05`.
- A scale bar (bottom left) shows progress.
- Motion uses framer-motion `useScroll`, smoothed with a spring, plus Lenis smooth scrolling. Scroll progress is read inside `useFrame`, so React never re-renders while you scroll.
- The canvas pauses when off screen.
- Below 1024px, and with reduced motion, a flat SVG plan (`PlanFlat`) replaces the 3D scene and the chapters stack.

After the story come three plain sections: the composer ("What should we build?"), the workspace table, and an ink close band.

The scene palette follows the theme: a white model with ink outlines on paper, or a graphite model with light outlines on the night sheet.

### Workspace (Operate)

An IDE layout: files on the left, the editor in the centre, the agent on the right, and terminal, checks and timeline at the bottom. The chrome is paper-toned, with violet only for the active state. The Context Tray strip above the editor shows the files in the model's window inside a dashed violet border, the same window as on the landing page.

### Settings and first run (Operate)

Large display heading, then two sheets side by side: a radio list of providers, and a "Connect X" sheet with key → check → model → save. The privacy line ("Your key stays on this computer…") is always visible next to the save button.

## Motion

- Ease `cubic-bezier(.16, 1, .3, 1)`.
- Entrances use a short fade-up or clip-path reveal and run once.
- Nothing loops except live-status pulses and the busy spinner.
- All decorative motion is turned off under `prefers-reduced-motion`.

## Don'ts

- No rounded-2xl cards, gradients, glassmorphism or glowing shadows.
- No second accent colour. Violet carries meaning; never use it as decoration.
- No text sitting loose on the page beside boxes. Every group is either a sheet, or plain text aligned to the 1440px content column.
- No fabricated metrics, logos or testimonials (see PRODUCT.md).
