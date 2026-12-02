# Context Agent

A coding agent that can work on projects much bigger than its model's context window.

You describe what you want, or point it at an existing codebase. It plans the work, writes the files, runs checks, and fixes what breaks. It runs on your own machine, with a local model through Ollama or your own API key for Claude, OpenAI, Gemini or Groq.

![Home page](docs/screenshots/home.png)

## Why I built it

Every model can only read so much text at once. A real codebase is usually far bigger than that, so most agents either cut things off or start guessing.

Context Agent keeps the whole project in a **Project Brain**: a map of every file, its classes and functions, and what imports what, built straight from the code. When the agent writes a file, it pulls in only the files that one depends on. If the project is small enough to fit, it skips all of this and just reads everything.

![Each step reads only what it needs](docs/screenshots/story.png)

## What it looks like

The workspace is a normal IDE layout: files on the left, code in the middle, the agent on the right, and the terminal and checks at the bottom. The strip above the editor shows which files the model can see right now.

![Workspace](docs/screenshots/workspace.png)

You pick the model in the app. Paste a key, click check, choose a model, and save. Keys are stored only on your computer and are only sent to the provider you picked.

![Model and API keys](docs/screenshots/models.png)

## Getting started

You need Python 3.10+ and Node 18+. For a local model, also install [Ollama](https://ollama.com) and pull one, e.g. `ollama pull llama3.1:8b`.

```bash
pip install -r requirements.txt
cd frontend && npm install && cd ..
```

Then run `start.bat` on Windows or `./start.sh` on macOS/Linux, and open http://localhost:5173. The first screen asks you to connect a model.

To start the servers yourself: `python main.py` starts the backend on port 8088, and `npm run dev` inside `frontend/` starts the web app.

Neo4j is optional. If it's running (port 7687), the Project Brain uses it for the graph. Without it, everything still works from the code map.

## Three ways to use it

- **Build:** describe a new project and it writes it from scratch.
- **Open a codebase:** give it a folder path and ask for a change or a new feature.
- **Docs:** upload a spec (PDF, TXT, MD) and ask questions, or build from it.

## Where things are

```
backend/     FastAPI server, websocket, the Orchestrator
core/agent/  the agent loop: actions, checks, what the model sees
core/brain/  Project Brain (code map, Neo4j, ChromaDB)
frontend/    React app (home page, workspace, settings)
benchmarks/  benchmark tasks and runner
```

## Good to know

- A small local model (8B) works, but makes more mistakes on big projects. A stronger model makes a real difference.
- Generated projects run in their own virtual environment, and dangerous commands are blocked.
- It's a research project and still rough in places.

## License

For research and educational use.
