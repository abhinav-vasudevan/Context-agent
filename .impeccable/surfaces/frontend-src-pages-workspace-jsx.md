---
version: 2
slug: "frontend-src-pages-workspace-jsx"
primary_target: "frontend/src/pages/Workspace.jsx"
related_targets: ["frontend/src/pages/Home.jsx", "frontend/src/pages/Settings.jsx", "frontend/src/App.jsx"]
---

# Surface brief: Context Agent web app (home story + workspace IDE + settings)

Scope: frontend/src, the whole web app. Modes: Home is Persuade; Workspace, Settings and first-run setup are Operate.
Audience/job: developers driving an autonomous coding agent. They connect a model (their own key, or Ollama), describe a task, approve a plan, watch files get written and checked, and follow up in chat.
Constraints:
- The standard IDE layout the user asked for: files left, code centre, agent chat right, terminal bottom.
- Fast load, and smooth while streaming.
- Every feature kept: build, ingest and docs modes; plan approval; pause, resume and retry; permissions; stdin; the knowledge graph; model status; bring-your-own-key.

## Direction contract

THESIS: Context Agent fits a huge project into a small model by showing it only the slice each step needs. The app draws that as an architect's drawing set: the whole plan at small scale, and one exact detail at full scale. It replaces the rejected "Card Catalog" dark-oak world, which the user found untidy, with text and boxes scattered.

OWN-WORLD: Drawing Set.
- Drafting paper `#f4f4f0` and ink `#111318`, with a hairline drafting grid.
- Violet `#5b3cf0` is the selection window: what the model sees, the agent, focus and the primary action.
- Lime `#c5f03d` means written and passing. Redline `#de4226` means problems.
- Type: Archivo Variable (wide axis for display) and JetBrains Mono.
- Near-square corners, status as small squares, and white sheets with a low offset shadow.
- Dark theme is the night sheet. See DESIGN.md.

STORY:
- Home: five pinned chapters over a 3D massing model of a codebase. Too big to read → mapped from the AST → the window lifts only the linked files into a full-scale detail → written, run and checked → a small project fits whole.
- Then: start a project, your workspaces, and the close band.
- Workspace: the Context Tray shows the same violet window over the files the model has right now.

FIRST VIEWPORT:
- Home: the display headline "Big projects. Exact context. Working code.", primary "Start a project", secondary "Open a codebase", the model line, the 3D plan on the right, a title block caption and a scale bar.
- Workspace:
  - 48px title bar;
  - 56px rail;
  - side panel with call numbers (`A-01`…);
  - Context Tray above the editor tabs;
  - bottom panel with Terminal, Checks and Timeline;
  - agent panel on the right;
  - 28px status bar.

REFERENCE: The user's MedAI Control Tower (anatomical-atlas world, pinned 3D scroll story, Lenis). It is a reference for ambition and scroll craft only. Its palette, fonts and motifs are not reused.

## Unresolved
- None blocking. The three.js chunk (~240 kB gzip) is lazy-loaded, and the flat SVG shows until it arrives.
