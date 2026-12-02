# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Developers, as a public product. A developer installs Context Agent, connects a model — either their own API key for a cloud provider or a local model through Ollama — and uses it to build new software from a prompt or a specification document, or to change an existing codebase. They work the way they would with OpenCode, Claude Code or Gemini CLI: describe the task, review the plan, watch the agent work, then follow up in chat.

## Product Purpose

Context Agent is an autonomous coding agent. Given a request it plans, writes every file, runs automatic checks (syntax, lint, cross-file type checks, a smoke run) and fixes what they find, in one continuous conversation. Success for the user: they describe what they want once and get a working, consistent project or change, quickly, and they can see and steer what the agent is doing at every point.

## Positioning

It works on codebases and specifications far larger than the model's context window. A persistent Project Brain — a Neo4j knowledge graph and AST index of every file, plus a ChromaDB semantic index — lets the agent pull in only the slice it needs. When a project does fit in the window, nothing is split: the agent sees every file directly and behaves like any fast single-conversation agent. "Fit or retrieve" is the mechanism a neighbouring product cannot truthfully claim.

## Operating Context

- Runs locally: FastAPI backend (127.0.0.1:8088) plus a React web dashboard; optional Neo4j and Ollama services on the same machine.
- Three ways to start a workspace: build from a prompt or uploaded spec document, ingest an existing local codebase (absolute path), or a documents-only workspace for Q&A over uploaded files.
- A build goes: plan (read-only, reviewed and approved by the user, or auto-approved) → agent writes files → automatic checks → repair rounds → done. Follow-up chat messages go straight back to the agent.
- During a run the user sees streamed model output, files appearing and updating, plan steps completing, terminal/process output, permission prompts (e.g. installing dependencies) and stdin prompts from the running program.
- Users can pause, resume, retry, skip and cancel runs; workspaces persist and can be reopened.

## Capabilities and Constraints

- Model providers: Anthropic, OpenAI, Google Gemini, Groq (bring your own API key, entered in the UI and stored only on the user's machine) or a local Ollama model. First-run setup and Settings → Model handle it; no code or config edits.
- Project Brain: Neo4j graph (optional; degrades gracefully if absent), ChromaDB semantic store, AST indexing with no LLM calls.
- Knowledge graph visualisation of the Project Brain is a confirmed part of the UI.
- Terminology in the product: workspace, plan, step, agent, automatic checks, repair round, Project Brain, knowledge graph, ingest.
- Performance is a hard requirement: the web app must load fast and stay smooth — no laggy elements — even while the agent streams output. Visual ambition must never cost responsiveness.
- Frontend stack: React 19, Vite, Tailwind CSS 3, lucide-react icons, xterm, react-force-graph, framer-motion, Lenis, three.js via @react-three/fiber (landing scene only, lazy-loaded).

## Brand Commitments

- Name: Context Agent.
- Requested bar: production grade, clean and professional, at the level of top developer-tool products, with an ambitious scroll-animated landing story. Earlier looks (a plain dashboard, then the "Card Catalog" dark-oak IDE) were rejected as untidy. The current world is the Drawing Set (DESIGN.md).

## Evidence on Hand

- Benchmark harness in `benchmarks/` (8 tasks, 58 hidden tests). Measured so far: across 163 agent LLM calls on 6 projects, the largest prompt was 6,836 tokens (42% of a 16,384-token window) while 465,331 prompt tokens were processed (28.4× the window). Task-success numbers for the new engine are not measured yet.
- No customers, testimonials, logos, pricing, download counts or press exist. Do not fabricate any.

## Product Principles

1. Show the work: the user can always see what the agent is doing, on which file, and why it stopped.
2. Never split what fits: small tasks feel instant and simple; the large-codebase machinery appears only when it is needed.
3. The user stays in control: plans can be reviewed, runs paused or cancelled, permissions are asked for.
4. Fast before fancy: responsiveness and load time come first; every visual effect must be cheap.
5. Honest status: progress, errors and unresolved problems are reported plainly, never hidden behind optimism.
