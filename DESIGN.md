---
name: Context Agent
description: A coding-agent IDE that shows what the model can actually see.
colors:
  rail: "#0f0c0a"
  bg: "#15110e"
  panel: "#1b1612"
  raised: "#231c16"
  hover: "#2a221b"
  line: "#2f261e"
  line-2: "#3e3228"
  ink: "#ece3d0"
  ink-2: "#bcae95"
  ink-3: "#8b7c6b"
  ink-4: "#6a5d50"
  brass: "#c49a52"
  brass-2: "#d8b06a"
  brass-ink: "#1a140d"
  brass-tint: "rgba(196, 154, 82, 0.14)"
  danger: "#d9544a"
  danger-soft: "#e3a49d"
  danger-tint: "rgba(217, 84, 74, 0.13)"
  ok: "#84b072"
  ok-tint: "rgba(132, 176, 114, 0.13)"
  warn: "#dcaa46"
  info: "#86a6d8"
  card: "#ede4cf"
  card-ink: "#2a231b"
  card-rule: "#c8372d"
  card-ruling: "#b7c5dc"
  call: "#36598f"
  tok-kw: "#d9a35b"
  tok-str: "#a8c07b"
  tok-num: "#db9273"
  tok-com: "#7d6f61"
  tok-fn: "#ead9b2"
  tok-cls: "#94b6da"
  tok-dec: "#c9a0d6"
  tok-op: "#bcae95"
  tok-builtin: "#e0b97e"
typography:
  display:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "30px"
    fontWeight: 600
    lineHeight: 1.15
    letterSpacing: "-0.025em"
  headline:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "26px"
    fontWeight: 600
    letterSpacing: "-0.02em"
  title:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "14px"
    fontWeight: 600
  body:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  body-sm:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: "18px"
  label:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 600
    letterSpacing: "0.06em"
  caption:
    fontFamily: "Schibsted Grotesk, ui-sans-serif, system-ui, sans-serif"
    fontSize: "10.5px"
    fontWeight: 400
    lineHeight: "14px"
  code:
    fontFamily: "Red Hat Mono, ui-monospace, monospace"
    fontSize: "12.5px"
    fontWeight: 400
    lineHeight: "20px"
  call-number:
    fontFamily: "Red Hat Mono, ui-monospace, monospace"
    fontSize: "10px"
    fontWeight: 400
    fontFeature: "tnum"
rounded:
  card: "3px"
  xs: "4px"
  sm: "6px"
  md: "8px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  "1": "4px"
  "2": "8px"
  "2.5": "10px"
  "3": "12px"
  "4": "16px"
  title-bar: "40px"
  rail: "48px"
  status-bar: "24px"
  panel-header: "36px"
  row: "24px"
components:
  button-primary:
    backgroundColor: "{colors.brass}"
    textColor: "{colors.brass-ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "28px"
  button-primary-hover:
    backgroundColor: "{colors.brass-2}"
  button-secondary:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    typography: "{typography.body-sm}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "28px"
  button-secondary-hover:
    backgroundColor: "{colors.hover}"
  button-ghost:
    backgroundColor: "transparent"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    padding: "0 12px"
    height: "28px"
  button-ghost-hover:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.ink}"
  icon-button:
    textColor: "{colors.ink-3}"
    rounded: "{rounded.sm}"
    size: "26px"
  field:
    backgroundColor: "{colors.bg}"
    textColor: "{colors.ink}"
    rounded: "{rounded.md}"
    padding: "8px 10px"
  mode-badge:
    textColor: "{colors.ink-2}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: "0 6px"
    height: "18px"
  mode-badge-retrieve:
    textColor: "{colors.brass}"
  index-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-ink}"
    rounded: "{rounded.card}"
  tray-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-ink}"
    rounded: "{rounded.card}"
    padding: "8px 10px 6px"
    width: "150px"
  workspace-card:
    backgroundColor: "{colors.card}"
    textColor: "{colors.card-ink}"
    rounded: "{rounded.card}"
    padding: "12px 12px 10px"
  kbd:
    textColor: "{colors.ink-3}"
    typography: "{typography.caption}"
    rounded: "{rounded.xs}"
    padding: "0 4px"
  rail-item:
    textColor: "{colors.ink-3}"
    rounded: "{rounded.md}"
    size: "36px"
  rail-item-active:
    backgroundColor: "{colors.hover}"
    textColor: "{colors.brass}"
  status-pill:
    backgroundColor: "{colors.panel}"
    textColor: "{colors.ink-2}"
    rounded: "{rounded.sm}"
    padding: "0 8px"
    height: "24px"
  agent-composer:
    backgroundColor: "{colors.bg}"
    rounded: "{rounded.lg}"
  inline-card:
    backgroundColor: "{colors.panel}"
    rounded: "{rounded.lg}"
---

# Design System: Context Agent

## Overview

**Creative North Star: "The Card Catalog"**

Context Agent is a library card catalog for a codebase. The shell is dark oak: near-black warm browns stepped in small tonal increments from the rail outward, separated by hairlines rather than boxes. Warm white ink carries the text. Brass is the only working accent: it marks what is selected, what is primary and what is happening now. Everything the model can see is an index card: ruled cream stock with a red top rule, a blue call number and a token weight. The Context Tray, a row of those cards above the editor, is the signature of the product; it answers "what is the agent looking at" before any other question.

Density is IDE density. Body text is 13px, interface rows are 24px, buttons are 28px, and the standard layout (activity rail, side panel, editor, bottom panel, agent panel, status bar) is kept because users asked for it. The world lives in materials and marks, not in rearranged furniture. Card stock is reserved: it appears only where something is a catalogued item (a file in context, a workspace in the drawer), so the cream reads as meaning, never decoration.

Motion is quiet. State changes fade in 120ms; one moment is authored: a card being pulled into the tray drops 10px with a slight tilt and settles. Status is printed, not animated: hairline ring for pending, brass for active, green check for done, struck-through for skipped.

**Key Characteristics:**
- Dark oak shell with tonal layering, hairline separators, no grey.
- Brass as the single working accent; catalog red only for errors and the card's top rule.
- Ruled index-card stock reserved for catalogued items (Context Tray cards, Home workspace cards).
- Call numbers (C-001…) on every file, in Red Hat Mono, derived from workspace state.
- States as printed marks; one authored motion (the card pull).

## Colors

A warm, low-chroma oak ramp with one metal accent and one stationery material.

### Primary
- **Catalog Brass** (brass): selection, primary buttons, the active rail item, the active tab's top rule, the active editor icon, in-context dots, the input caret, focus rings and the context meter fill. 7.2:1 on the editor background.
- **Polished Brass** (brass-2): hover state of brass fills; also the label colour of a modified file name.
- **Brass Ink** (brass-ink): text and icons placed on a brass fill (7:1).
- **Brass Wash** (brass-tint): 14% brass for focus glows, search-match highlights and the permission card ground.

### Secondary
- **Catalog Red** (danger): errors only. Failed step marks, failed action rows, problem counts, deleted-line counts, the disconnected dot. Text use clears 4.7:1 on the editor background.
- **Faded Red Ink** (danger-soft): body text of error messages on dark ground (9:1), where full danger red would be too loud for a paragraph.
- **Red Wash** (danger-tint): ground of error notes and failed action rows, always paired with a danger border at 35–40%.

### Tertiary
- **Card Stock** (card): the index card material. Nothing else in the interface is cream.
- **Card Ink** (card-ink): all text on card stock (12:1); secondary card text uses it at 55–70% opacity.
- **Card Top Rule** (card-rule): the 3px red rule across the top of every index card and the logo's card. Not used for errors.
- **Card Ruling** (card-ruling): pale blue ruled lines on card stock, every 14px starting 18px down.
- **Call Number Blue** (call): call numbers printed on card stock (5.6:1 on card).

### Neutral
- **Rail Oak** (rail): title bar, activity rail and status bar, the darkest frame.
- **Editor Oak** (bg): editor, code view, terminal, inputs and the page background.
- **Panel Oak** (panel): side panel, agent panel, bottom panel, tab strip, Context Tray strip, dialogs.
- **Raised Oak** (raised): buttons, action rows, user message bubbles, meter tracks.
- **Hover Oak** (hover): hover and selected-row ground, the active rail item ground.
- **Hairline** (line): every separator between regions and rows.
- **Strong Hairline** (line-2): control borders (buttons, fields, pills), the pending step ring, scrollbar thumbs.
- **Warm White** (ink): primary text, 14.7:1.
- **Parchment** (ink-2): secondary text and body copy of agent messages, 8.6:1.
- **Dust** (ink-3): metadata, panel titles, inactive icons, 4.6:1 on bg.
- **Faint Dust** (ink-4): placeholders, separators in breadcrumbs, line-number gutter. 2.95:1 on bg, so it is not for text a user must read.
- **Status hues:** ok (green) for done marks, passed checks, added files and line counts; warn (amber) for the context meter above 65% and warning status; info (blue) for links and class symbols in the Brain list.

### Syntax
The code view uses its own warm scheme (tok-kw keyword amber, tok-str sage, tok-num terracotta, tok-com italic dust, tok-fn pale gold, tok-cls steel blue, tok-dec lilac, tok-op parchment, tok-builtin light brass). These colours appear only inside code.

### Named Rules
**The One Metal Rule.** Brass is the only accent that means "selected, primary or now". A second accent colour for selection or primary actions is never introduced.

**The Red Means Wrong Rule.** Catalog red (danger) appears only when something failed or was removed. The card's top rule is a separate, darker red (card-rule) and is never reused as an error colour, and errors never borrow it.

**The Card Stock Rule.** Cream card stock is used only for catalogued items: a file in the model's context (Context Tray) or a workspace in the drawer (Home). Dialogs, notes, plan cards and panels stay oak.

## Typography

**Display Font:** Schibsted Grotesk (with ui-sans-serif, system-ui)
**Body Font:** Schibsted Grotesk (self-hosted variable, 100–900)
**Label/Mono Font:** Red Hat Mono (with ui-monospace), self-hosted variable

**Character:** Schibsted Grotesk is a sturdy newsroom grotesque, plain enough for dense IDE chrome and firm enough at 30px to head a page. Red Hat Mono is the catalogue's typewriter: code, file paths, call numbers, token counts and model names.

### Hierarchy
- **Display** (600, 30px, 1.15, -0.025em): the Home page question only.
- **Headline** (600, 26px, -0.02em): the workspace Overview title.
- **Title** (600, 13–15px): panel and card headings (Agent, Plan, Workspaces, empty-state headings at 15px).
- **Body** (400, 13px, 1.5): base text, agent messages (line-height 1.6), user bubbles. Intro copy is capped at 60ch.
- **Body small** (400, 12.5px, 18px): file tree rows, tabs, buttons, plan rows.
- **Label** (600, 11px, 0.06em, uppercase): side-panel titles (EXPLORER, SEARCH, PLAN) only.
- **Caption** (400, 10.5px, 14px): hints, meta counts, status bar, keyboard caps.
- **Code** (Red Hat Mono 400, 12.5px, 20px line): the code and diff views; terminal at 12px/18px.
- **Call number** (Red Hat Mono 400, 10–10.5px, tabular figures): C-001 and W-001 marks, token weights, A/M/D badges.

### Named Rules
**The Typewriter Rule.** Anything that is a machine fact (path, call number, token count, line number, model id, command) is set in Red Hat Mono with tabular figures. Sentences are never set in mono.

**The Panel Label Rule.** Uppercase tracked type is reserved for the 11px side-panel title, which is the panel's heading. It is never placed above another heading as a kicker.

## Layout

The workspace is a fixed full-height IDE grid with no page scroll (body overflow hidden): a 40px title bar (breadcrumb, centred 460px command field, model chip, status pill, pause/stop), a 48px activity rail, a resizable side panel (264px default, 190–480px), the main column (Context Tray strip, 36px tab strip, 28px file header, code view, resizable bottom panel 210px default, 110–520px), a resizable agent panel (400px default, 320–640px) and a 24px status bar. Resize handles are 1px hairlines with a 7px hit area that turns brass on hover or drag; sizes persist per browser.

At 1000px and below the side panel and agent panel become slide-over drawers (320px and 440px, capped at viewport minus the rail) over a 50% black scrim, the title bar goes compact (icon search, Agent toggle) and the bottom panel takes 30% height.

Home is a centred 1180px column with 32px gutters (16px on phones): the start form on the left, a 420px workspace drawer on the right from 1024px up, stacked below that. The workspace Overview is a 760px reading column.

Spacing follows the 4px Tailwind scale. Rows are 24px (tree, search hits, Brain symbols), 28px (changes), 36px (palette items). Panel padding is 12px; the agent message list uses 14px with 16px between turns.

## Elevation & Depth

Depth is tonal first: rail is darkest, editor next, panels and raised controls step lighter, and hairlines do the separating. Shadows are used only for things that physically sit above the desk: index cards, the command palette and slide-over drawers.

### Shadow Vocabulary
- **Card on desk** (`box-shadow: 0 1px 0 rgba(0,0,0,.35), 0 6px 14px -8px rgba(0,0,0,.6)`): every index card.
- **Palette** (`box-shadow: 0 24px 60px -12px rgba(0,0,0,.7)`): the command palette dialog.
- **Drawer** (`box-shadow: 12px 0 32px -12px rgba(0,0,0,.6)`, mirrored for the right drawer): narrow-screen slide-overs.
- **Panel lip** (`box-shadow: 0 -10px 18px -10px rgba(0,0,0,.7)`): the bottom panel on narrow screens.
- **Focus glow** (`box-shadow: 0 0 0 3px` brass-tint): focused fields and the agent composer.

### Named Rules
**The Flat Oak Rule.** Oak surfaces never carry shadows at rest. Only card stock, dialogs and drawers lift.

## Shapes

Corners are small and functional. Index cards are nearly square (3px) because they are paper. Keyboard caps, inline code and focus outlines use 4px; buttons, icon buttons, pills and tags 6px; fields, rail items, action rows and notes 8px; larger inline cards (plan, permission, program input), the command palette, the composer and user bubbles 12px; the Home start form 16px. Dots, badges and meters are fully round. User bubbles cut their bottom-right corner to 2px. Keyboard caps carry a 2px bottom border to read as keys.

## Components

### Buttons
Compact and solid, like drawer pulls.
- **Shape:** gently rounded (6px), 28px tall (24px in the title bar, 32px for full-width panel actions), 12px side padding, 12.5px medium label, 6px icon gap.
- **Primary:** brass fill with brass-ink label; hover goes to polished brass. One per region (Approve and build, Plan it, Allow, Send).
- **Secondary:** raised oak with a strong-hairline border; hover to hover oak.
- **Ghost:** transparent, parchment label; hover gains hover oak and warm white.
- **Danger:** dark red ground with a red-brown border and pale red label (Stop).
- **Press / disabled:** 1px downward press over 80ms; disabled at 45% opacity with a not-allowed cursor.
- **Icon button:** 26px square, dust icon, hover oak on hover, brass when pressed. The composer's send button is a 28px brass square at 8px radius.

### Chips
- **Mode badge:** 18px caption text with a 4px radius and a hairline border. "Full view" is parchment on strong hairline; "Map + retrieve" is brass on a 60% brass border.
- **Attachment chip:** 24–28px, raised oak, brass paperclip, inline remove button.
- **Status pill:** 24px, panel ground, strong hairline, a status-coloured dot (or spinner while busy) and parchment text.

### Cards / Containers
- **Index card:** card stock, 3px corners, card-on-desk shadow, 3px red top rule, blue ruling every 14px from 18px down. Hover lifts 2px over 150ms.
- **Inline cards (agent panel):** panel or raised oak, strong hairline, 12px corners, 12–14px padding. Footer bands use raised oak at 50%.
- **Notes:** 8px rows: done notes on green wash with a 30% green border; errors on red wash with a 35% red border and faded red ink.
- **Action rows:** 8px, raised oak at 60% with a hairline, a verb in dust, a mono file name in warm white and its call number, ending in a green or red result mark.

### Inputs / Fields
- **Style:** editor-oak ground, strong hairline border, 8px radius, 8px × 10px padding (28–32px high in compact rows).
- **Focus:** the border turns brass and gains the 3px brass-wash glow. The agent composer applies the same treatment through focus-within.
- **Placeholder:** faint dust.

### Navigation
- **Activity rail:** 48px rail oak; 36px items at 8px radius with 18px icons (1.75 stroke). Rest is dust; hover is warm white on hover oak; active is brass on hover oak. Count badges are brass circles with brass-ink tabular figures. Home and Settings sit at the bottom.
- **Editor tabs:** 36px strip on panel oak, hairline dividers. The active tab takes the editor ground, a 2px brass top rule and a brass icon.
- **Bottom panel tabs:** 32px, with a 2px brass underline inset 8px on the active tab and a count chip (red wash when problems exist, green wash when clear).
- **Command palette:** 600px dialog 12vh from the top, 44px search row, 36px items; the selected row gets hover oak and a brass icon.

### Context Tray (signature)
A 32px strip on panel oak above the editor: a disclosure, the mode badge (Full view or Map + retrieve), a token meter (6px track, brass fill, amber above 65%, red above 85%, mono count "6.8k / 16k"), and "N cards on the desk". Below it is a horizontal row of 150px index cards, 10px apart. Each card shows the call number (call blue, mono 10px) and token weight top-right, the file name (12px semibold) and the folder (10px, 55% card ink). The active file's card gets a 2px brass ring offset 2px from the panel. A file entering context plays the card pull.

### Step marks
Printed, 16px: pending is a hairline ring (line-2); active is a brass disc with a brass-ink spinner; done is a green disc with a 3-weight check in editor oak; failed is a red disc with an X; skipped is a hairline ring with a ban glyph, and its label is struck through in faint dust.

### Call numbers
Every file carries C-001… numbered by plan order, then path order for unplanned files, skipping agent bookkeeping files. Numbers belong to the workspace, so every viewer sees the same ones. They appear in the tree, tabs, file header, plan rows, action rows, changes list and on tray cards.

### Motion
- **Card pull** (`card-pull`, 320ms, cubic-bezier(.16,1,.3,1)): from translateY(-10px) rotate(-1.5deg) at opacity 0 to rest. The only authored moment.
- **Arrive** (`fade-up`, 180ms, same curve): 4px rise for new messages, action rows, inline cards, drawers and the palette.
- **State transitions:** 120ms ease on colour, border and shadow; 80ms press; 500ms ease-out on meter widths.
- **Live signals:** a 1.4s pulsing dot while the agent works, a 1s stepped brass caret while text streams.
- **Reduced motion:** every animation stops and transition durations drop to zero.

## Do's and Don'ts

### Do:
- **Do** use brass (#c49a52) as the only selection, primary and active colour, with brass-ink text on brass fills.
- **Do** put a call number in Red Hat Mono with tabular figures next to every file reference, derived from plan order then path order.
- **Do** separate oak regions with 1px hairlines (#2f261e) and step surfaces tonally (rail → bg → panel → raised → hover).
- **Do** show state with printed marks: hairline ring pending, brass active, green check done, struck-through skipped, red disc failed.
- **Do** keep card stock for catalogued items, with the 3px red top rule, 14px blue ruling and 3px corners.
- **Do** reserve the card pull for a card entering the Context Tray; everything else arrives with the 180ms fade-up or not at all.
- **Do** honour prefers-reduced-motion by stopping all animation.

### Don't:
- **Don't** introduce grey neutrals or a blue selection accent; the shell is warm oak and the accent is brass.
- **Don't** use catalog red for anything but failures and removals, or reuse the card's top-rule red as an error colour.
- **Don't** set cream card stock on dialogs, notes, plan cards or panels.
- **Don't** put readable text in ink-4 (#6a5d50); at 2.95:1 it is for placeholders, gutters and separators.
- **Don't** put shadows on oak surfaces at rest.
- **Don't** add a second authored motion moment, a bounce or an animated status where a printed mark will do.
- **Don't** set sentences in mono or machine facts in the sans.
