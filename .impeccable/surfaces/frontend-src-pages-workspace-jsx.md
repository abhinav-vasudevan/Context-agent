---
version: 1
slug: "frontend-src-pages-workspace-jsx"
primary_target: "frontend/src/pages/Workspace.jsx"
related_targets: ["frontend/src/pages/Dashboard.jsx"]
---

# Surface brief: Context Agent web app (workspace IDE + home + settings)

Scope: frontend/src — the whole web app. Mode: Operate.
Audience/job: developers driving an autonomous coding agent; they describe a task, approve a plan, watch files get written and checked, follow up in chat.
Constraints: standard IDE layout the user explicitly asked for (files left, code center, agent chat right, terminal bottom); fast load, smooth while streaming; every current feature kept (build/ingest/docs modes, plan approval, pause/resume/retry, permissions, stdin, knowledge graph, model status).

## Direction contract

THESIS: A coding-agent IDE that shows what the model can actually see. It refuses the category default of a grey VS Code clone with one blue accent: the shell is dark oak, and the agent's context is a tray of index cards you can read at a glance.

OWN-WORLD: Card Catalog. Dark oak shell (#0f0c0a rails, #15110e editor, #1b1612 panels, #2f261e hairlines), warm white text (#ece3d0), brass (#c49a52) for selection, primary actions and the active item, catalog red (#d0473a) only for errors and the card's top rule, ruled-card stock (#ede4cf) used only for index cards. Geist for UI, Geist Mono for code, paths and call numbers. Every file carries a call number (C-001…) in order of first appearance. States are printed marks: hairline ring pending, brass fill active, green check done, struck through skipped.

STORY: The visitor sees which files are open, what the agent is doing right now and to which file, how much of the context window is used and whether the project fits (Full view) or is being retrieved (Map + retrieve); they approve the plan, watch cards get pulled and files change, see the checks pass or get repaired, and follow up in chat.

FIRST VIEWPORT: 40px title bar (workspace breadcrumb, Ctrl+K command field centered, model chip, run status, pause/stop). 48px activity rail left (Explorer, Search, Changes, Plan, Brain; Home, Settings at bottom). 260px side panel (file tree with call numbers, in-context dots, A/M badges). Center: Context Tray strip (token meter, mode badge, index cards) above editor tabs and the code view with line numbers, syntax colour and changed-line gutter; resizable bottom panel (Terminal, Checks, Timeline). 380px agent panel right (messages, action rows, inline plan/permission/input cards, composer). 24px status bar. Primary action (Approve & build / Send) sits in the agent panel.

FORM: Card Catalog, position 5 on the ordered grounded list (library card catalog), assigned by the roll; seed: 333ea6157ce3be13. Raises: call numbers in strict sequence (from Factory catalog sleeve); states as printed marks (from centre-rail reference); step bars whose length is real duration (from Labanotation); dense whole-cell workspace grid (from convention catalog). Signature move: the Context Tray.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## Unresolved
- Bring-your-own-key providers (Anthropic, OpenAI) need backend support; Settings shows them as the next update until then.
