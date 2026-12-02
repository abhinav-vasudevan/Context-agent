"""
Context Agent — FastAPI Server

Entry point for the web backend. Serves the REST API and WebSocket
for the React frontend.

Run with: python -m backend.server
"""

import asyncio
import logging
import sys
from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, HTTPException, UploadFile, File, Form
import shutil
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional

# Ensure the project root is in the path
sys.path.insert(0, str(Path(__file__).parent.parent))

import config
from backend.ws_manager import ConnectionManager
from backend.orchestrator import Orchestrator
from models.state import ProjectState

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
log = logging.getLogger(__name__)

# ── Global state ──────────────────────────────────────────────────────
ws_manager = ConnectionManager()
orchestrator = Orchestrator(ws_manager)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    log.info("Context Agent backend starting on %s:%d", config.BACKEND_HOST, config.BACKEND_PORT)
    yield
    log.info("Context Agent backend shutting down")


# ── FastAPI App ───────────────────────────────────────────────────────
app = FastAPI(
    title="Context Agent",
    description="AI Coding Agent Backend",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Pydantic Models ──────────────────────────────────────────────────

class CreateProjectRequest(BaseModel):
    name: str
    prompt: str = ""

class PromptRequest(BaseModel):
    prompt: str

class InputRequest(BaseModel):
    text: str

class PermissionResponse(BaseModel):
    granted: bool

class LoadProjectRequest(BaseModel):
    workspace_path: str

class IngestRequest(BaseModel):
    name: str
    path: str

class FollowupRequest(BaseModel):
    text: str

class UpdateModelRequest(BaseModel):
    model_name: str


# ── REST Endpoints ────────────────────────────────────────────────────

@app.post("/api/settings/model")
async def update_model(req: UpdateModelRequest):
    """Update the global LLM model."""
    config.GROQ_MODEL = req.model_name

    # Re-initialize the Orchestrator's LLMClient so it picks up the new model
    if orchestrator.llm:
        from core.llm_client import LLMClient
        orchestrator.llm = LLMClient()
        if orchestrator.master_planner:
            orchestrator.master_planner.llm = orchestrator.llm
        if orchestrator.coder:
            orchestrator.coder.llm = orchestrator.llm
        if orchestrator.fixer:
            orchestrator.fixer.llm = orchestrator.llm

    return {"success": True, "model": req.model_name}

class ProviderSaveRequest(BaseModel):
    provider: str
    model: str = ""
    api_key: Optional[str] = None      # None keeps the saved key, "" removes it
    ollama_url: Optional[str] = None


class ProviderTestRequest(BaseModel):
    provider: str
    api_key: Optional[str] = None
    ollama_url: Optional[str] = None


@app.get("/api/settings/providers")
async def get_providers():
    """Providers, which ones have a saved key (preview only, never the key) and the active choice."""
    from core import provider_settings
    return provider_settings.load().public()


@app.post("/api/settings/providers/test")
async def test_provider(req: ProviderTestRequest):
    """Check a key (or the local Ollama server) by listing its models — costs no tokens."""
    from core import provider_settings
    if req.provider not in provider_settings.PROVIDERS:
        raise HTTPException(status_code=400, detail="Unknown provider")
    s = provider_settings.load()
    key = (req.api_key or "").strip() or s.keys.get(req.provider, "")
    try:
        models = await provider_settings.list_models(req.provider, key, req.ollama_url or s.ollama_url)
    except RuntimeError as e:
        return {"ok": False, "error": str(e), "models": []}
    default = provider_settings.PROVIDERS[req.provider]["default_model"]
    if req.provider == s.provider and s.model in models:
        suggested = s.model                       # keep the model already in use
    else:
        suggested = default if default in models else (models[0] if models else None)
    return {"ok": True, "models": models, "suggested": suggested}


@app.post("/api/settings/providers")
async def save_provider(req: ProviderSaveRequest):
    """Save the provider, key and model, and switch the running agent to them immediately."""
    from core import provider_settings
    if req.provider not in provider_settings.PROVIDERS:
        raise HTTPException(status_code=400, detail="Unknown provider")
    s = provider_settings.load()
    keys = dict(s.keys)
    if req.api_key is not None:
        if req.api_key.strip():
            keys[req.provider] = req.api_key.strip()
        else:
            keys.pop(req.provider, None)
    new = provider_settings.ProviderSettings(
        provider=req.provider, model=req.model.strip(), keys=keys,
        ollama_url=(req.ollama_url.strip() if req.ollama_url is not None else s.ollama_url),
    )
    if new.spec["needs_key"] and not new.api_key:
        raise HTTPException(status_code=400, detail=f"Add your {new.spec['name']} API key first.")
    if not new.model:
        raise HTTPException(status_code=400, detail="Pick a model.")
    provider_settings.save(new)
    orchestrator.reload_llm()
    return new.public()


@app.delete("/api/settings/providers/{provider}/key")
async def remove_provider_key(provider: str):
    """Forget a saved key. If that provider was in use, fall back to the local model."""
    from core import provider_settings
    s = provider_settings.load()
    keys = {k: v for k, v in s.keys.items() if k != provider}
    new = provider_settings.ProviderSettings(s.provider, s.model, keys, s.ollama_url)
    if s.provider == provider:
        new = provider_settings.ProviderSettings("ollama", config.OLLAMA_MODEL, keys, s.ollama_url)
    provider_settings.save(new)
    orchestrator.reload_llm()
    return new.public()


@app.get("/api/health")
async def health_check():
    """Check if the backend and Ollama are running."""
    from core.llm_client import LLMClient
    llm = LLMClient()
    health = await llm.health_check()
    return {
        "backend": "ok",
        "ollama": health,
    }


@app.get("/api/projects")
async def list_projects():
    """List all saved projects."""
    projects = ProjectState.list_projects(config.PROJECTS_DIR)
    return {"projects": projects}


@app.post("/api/project/create")
async def create_project(
    name: str = Form(...),
    prompt: str = Form(""),
    mode: str = Form("build"),
    file: UploadFile = File(None)
):
    """Create a new project."""
    if file:
        # We need a temporary place or just let orchestrator handle it.
        # But wait, orchestrator doesn't know where to save until it creates the workspace.
        pass

    result = await orchestrator.create_project(name, prompt, mode=mode)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Failed to create project"))

    if file:
        docs_dir = orchestrator.workspace_dir / "documents"
        docs_dir.mkdir(exist_ok=True)
        saved_file_path = docs_dir / file.filename
        with open(saved_file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        # If build mode, auto-trigger the plan generation
        if mode == "build":
            asyncio.create_task(orchestrator.auto_build_from_file(str(saved_file_path), prompt))

    return result


@app.post("/api/project/load")
async def load_project(req: LoadProjectRequest):
    """Load an existing project."""
    result = await orchestrator.load_project(req.workspace_path)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Failed to load project"))
    return result


@app.post("/api/project/ingest")
async def ingest_project(req: IngestRequest):
    """Create a project from an existing codebase path and ingest it."""
    result = await orchestrator.create_project(name=req.name, prompt="", target_dir=req.path, mode="ingest")
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Failed to setup workspace for ingestion"))

    # Trigger ingestion in background so UI can transition and listen to progress events
    import asyncio
    asyncio.create_task(orchestrator.ingest_codebase())
    return result


@app.get("/api/project/state")
async def get_project_state():
    """Get the current project state."""
    if not orchestrator.state:
        raise HTTPException(status_code=404, detail="No project loaded")
    return {"project": orchestrator.state.to_api_dict()}


@app.get("/api/graph")
async def get_architecture_graph():
    """Get the architecture overview graph from Neo4j."""
    if not getattr(orchestrator, 'brain', None) or not orchestrator.brain.graph:
        return {"success": False, "graph": {"nodes": [], "links": []}}
    try:
        project_name = orchestrator.state.project_name if orchestrator.state else None
        graph_data = orchestrator.brain.graph.get_graph_data(project_name=project_name)
        return {"success": True, "graph": graph_data}
    except Exception as e:
        return {"success": False, "error": str(e), "graph": {"nodes": [], "links": []}}



@app.get("/api/brain/graph")
async def get_brain_graph():
    """File-level Project Brain graph built from the AST: every source file,
    its classes/functions, and the real imports between files. Deterministic,
    so it works with or without Neo4j; reports whether Neo4j is connected."""
    from core.agent.workspace import (list_source_files, read_text, python_imports,
                                      resolve_local_import)
    import ast as _ast
    if not orchestrator.workspace_dir:
        return {"nodes": [], "links": [], "neo4j": False, "stats": {}}
    ws = orchestrator.workspace_dir
    files = list_source_files(ws)
    nodes, links = [], []
    symbol_total = 0
    for rel in files:
        text = read_text(ws, rel) or ""
        symbols = []
        if rel.endswith(".py"):
            try:
                tree = _ast.parse(text)
                for n in tree.body:
                    if isinstance(n, _ast.ClassDef):
                        symbols.append({"name": n.name, "kind": "class"})
                    elif isinstance(n, (_ast.FunctionDef, _ast.AsyncFunctionDef)):
                        symbols.append({"name": n.name, "kind": "function"})
            except SyntaxError:
                pass
            for mod in python_imports(text):
                dep = resolve_local_import(mod, rel, files)
                if dep and dep != rel and not any(l["source"] == rel and l["target"] == dep for l in links):
                    links.append({"source": rel, "target": dep, "type": "IMPORTS"})
        symbol_total += len(symbols)
        nodes.append({"id": rel, "lines": text.count("\n") + 1 if text else 0, "symbols": symbols})
    neo4j = bool(getattr(orchestrator, "brain", None) and orchestrator.brain.graph.is_available)
    return {"nodes": nodes, "links": links, "neo4j": neo4j,
            "stats": {"files": len(nodes), "symbols": symbol_total, "imports": len(links)}}


@app.get("/api/search")
async def search_workspace(q: str, regex: bool = False, limit: int = 200):
    """Search the workspace's source files (case-insensitive)."""
    import re as _re
    from core.agent.workspace import list_source_files, read_text
    if not orchestrator.workspace_dir or not q.strip():
        return {"results": [], "truncated": False}
    try:
        rx = _re.compile(q if regex else _re.escape(q), _re.IGNORECASE)
    except _re.error as e:
        raise HTTPException(status_code=400, detail=f"Invalid regex: {e}")
    results, truncated = [], False
    for rel in list_source_files(orchestrator.workspace_dir):
        text = read_text(orchestrator.workspace_dir, rel)
        if text is None:
            continue
        for n, line in enumerate(text.split("\n"), 1):
            m = rx.search(line)
            if m:
                results.append({"path": rel, "line": n, "text": line[:240], "start": m.start(), "end": m.end()})
                if len(results) >= limit:
                    truncated = True
                    break
        if truncated:
            break
    return {"results": results, "truncated": truncated}


@app.post("/api/project/followup")
async def project_followup(text: str = Form(...), files: List[UploadFile] = File(None)):
    """Trigger a manual fix/followup for the project, with optional files."""
    if not orchestrator.state:
        raise HTTPException(status_code=404, detail="No project loaded")

    # Process files if any
    file_paths = []
    if files:
        docs_dir = orchestrator.workspace_dir / "documents"
        docs_dir.mkdir(exist_ok=True)
        for file in files:
            file_path = docs_dir / file.filename
            with open(file_path, "wb") as buffer:
                shutil.copyfileobj(file.file, buffer)
            file_paths.append(str(file_path))

    result = await orchestrator.handle_manual_fix(text, file_paths)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Fix failed"))
    return result

@app.post("/api/plan/generate")
async def generate_plan(prompt: str = Form(...), files: List[UploadFile] = File(None)):
    """Generate the implementation plan, with optional files."""
    # Process files if any
    file_paths = []
    if files:
        if not orchestrator.workspace_dir:
            # We don't have a workspace yet? generate_plan runs after project/create.
            # So workspace should exist.
            pass
        else:
            docs_dir = orchestrator.workspace_dir / "documents"
            docs_dir.mkdir(exist_ok=True)
            for file in files:
                file_path = docs_dir / file.filename
                with open(file_path, "wb") as buffer:
                    import shutil
                    shutil.copyfileobj(file.file, buffer)
                file_paths.append(str(file_path))

    result = await orchestrator.generate_plan(prompt, file_paths)
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Plan generation failed"))
    return result


@app.post("/api/plan/approve")
async def approve_plan():
    """Approve the plan for execution."""
    result = await orchestrator.approve_plan()
    if not result["success"]:
        raise HTTPException(status_code=400, detail=result.get("error", "Cannot approve plan"))
    return result


@app.post("/api/execute/all")
async def execute_all():
    """Execute all plan steps."""
    # Run execution in background so API responds immediately
    asyncio.create_task(orchestrator.execute_all())
    return {"status": "execution_started"}


@app.post("/api/ingest")
async def ingest_codebase():
    """Trigger codebase ingestion pipeline."""
    # Run ingestion in background so API responds immediately
    asyncio.create_task(orchestrator.ingest_codebase())
    return {"status": "ingestion_started"}


@app.post("/api/execute/step/{step_number}")
async def execute_step(step_number: int):
    """Execute a specific plan step."""
    asyncio.create_task(orchestrator.execute_single_step(step_number))
    return {"status": "step_execution_started", "step": step_number}


@app.post("/api/process/input")
async def send_process_input(req: InputRequest):
    """Send input to the running process."""
    result = await orchestrator.send_input(req.text)
    return result


class RetryRequest(BaseModel):
    step_number: Optional[int] = None

@app.post("/api/execute/retry")
async def retry_execution(req: Optional[RetryRequest] = None):
    """Retry execution after a paused state (e.g. max fix attempts reached)."""
    step_num = req.step_number if req else None
    result = await orchestrator.retry_execution(step_num)
    return result


@app.post("/api/execute/skip")
async def skip_execution():
    """Skip the paused step and continue to the next phase."""
    result = await orchestrator.skip_execution()
    return result


@app.post("/api/process/kill")
async def kill_process():
    """Kill the running process."""
    result = await orchestrator.cancel_execution()
    return result


@app.post("/api/pause")
async def pause_execution():
    """Pause the orchestrator execution."""
    result = await orchestrator.pause_execution()
    return result


@app.post("/api/resume")
async def resume_execution():
    """Resume the orchestrator execution."""
    result = await orchestrator.resume_execution()
    return result


@app.post("/api/permission/respond")
async def respond_permission(req: PermissionResponse):
    """Respond to a permission request."""
    await orchestrator.respond_permission(req.granted)
    return {"status": "ok"}


@app.get("/api/file/{file_path:path}")
async def get_file(file_path: str):
    """Get content of a workspace file."""
    content = orchestrator.get_file_content(file_path)
    if content is None:
        raise HTTPException(status_code=404, detail="File not found")
    return {"file_path": file_path, "content": content}


@app.get("/api/files")
async def list_files():
    """List all files in the workspace."""
    files = orchestrator.list_workspace_files()
    return {"files": files}


# ── WebSocket ─────────────────────────────────────────────────────────

@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    """WebSocket endpoint for real-time communication with the frontend."""
    await ws_manager.connect(websocket)

    try:
        while True:
            data = await websocket.receive_json()
            msg_type = data.get("type", "")

            if msg_type == "input":
                # User sending input to the running process
                text = data.get("text", "")
                await orchestrator.send_input(text)

            elif msg_type == "permission":
                # User responding to a permission request
                granted = data.get("granted", False)
                await orchestrator.respond_permission(granted)

            elif msg_type == "cancel":
                # User requesting cancellation
                await orchestrator.cancel_execution()

            elif msg_type == "ping":
                await ws_manager.send_to(websocket, {"type": "pong"})

    except WebSocketDisconnect:
        await ws_manager.disconnect(websocket)
    except Exception as e:
        log.error("WebSocket error: %s", repr(e))
        await ws_manager.disconnect(websocket)


# ── Main ──────────────────────────────────────────────────────────────

def main():
    """Start the backend server."""
    import uvicorn
    uvicorn.run(
        "backend.server:app",
        host=config.BACKEND_HOST,
        port=config.BACKEND_PORT,
        reload=False,
        log_level="info",
    )


if __name__ == "__main__":
    main()

# ── Document Endpoints ──────────────────────────────────────────────

@app.post("/api/documents/ingest")
async def ingest_document(file: UploadFile = File(...), doc_id: str = Form(...)):
    if not orchestrator.workspace_dir:
        raise HTTPException(status_code=400, detail="No active project workspace.")

    # Save the uploaded file to a temporary location in the workspace
    docs_dir = orchestrator.workspace_dir / "documents"
    docs_dir.mkdir(exist_ok=True)
    file_path = docs_dir / file.filename

    with open(file_path, "wb") as buffer:
        shutil.copyfileobj(file.file, buffer)

    result = await orchestrator.ingest_user_document(str(file_path), doc_id)
    if not result["success"]:
        raise HTTPException(status_code=500, detail=result["error"])
    return result

@app.post("/api/documents/consolidate")
async def consolidate_documents():
    result = await orchestrator.consolidate_documents()
    if not result["success"]:
        raise HTTPException(status_code=500, detail=result["error"])
    return result
