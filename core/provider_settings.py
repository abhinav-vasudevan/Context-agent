"""
Model provider settings chosen by the user in the app (no code or config edits).

Stored per user at ~/.context_agent/settings.json — outside any project, so an
API key can never be committed with code. Keys are only ever sent to the
provider they belong to.

    {"provider": "anthropic", "model": "claude-opus-5-5",
     "keys": {"anthropic": "sk-ant-..."}, "ollama_url": "http://127.0.0.1:11434"}
"""

from __future__ import annotations

import json
import logging
import os
from dataclasses import dataclass, field
from pathlib import Path
from typing import Dict, List, Optional

import httpx

import config

log = logging.getLogger(__name__)

SETTINGS_PATH = Path(os.environ.get("CONTEXT_AGENT_HOME", Path.home() / ".context_agent")) / "settings.json"

# What the app shows for each provider. `context` is the usable input window
# the agent loop plans against (its "fit or retrieve" budget).
PROVIDERS: Dict[str, dict] = {
    "anthropic": {
        "name": "Anthropic Claude", "kind": "cloud", "needs_key": True, "default_model": "claude-opus-5-5",
        "context": 200_000, "key_url": "https://platform.claude.com/settings/keys", "key_hint": "sk-ant-…",
        "blurb": "Claude models. Strongest results for building and changing code.",
    },
    "openai": {
        "name": "OpenAI", "kind": "cloud", "needs_key": True, "default_model": None,
        "context": 128_000, "key_url": "https://platform.openai.com/api-keys", "key_hint": "sk-…",
        "blurb": "GPT models from OpenAI.",
    },
    "gemini": {
        "name": "Google Gemini", "kind": "cloud", "needs_key": True, "default_model": None,
        "context": 200_000, "key_url": "https://aistudio.google.com/apikey", "key_hint": "AIza…",
        "blurb": "Gemini models from Google AI Studio.",
    },
    "groq": {
        "name": "Groq", "kind": "cloud", "needs_key": True, "default_model": "llama-3.3-70b-versatile",
        "context": 32_768, "key_url": "https://console.groq.com/keys", "key_hint": "gsk_…",
        "blurb": "Very fast hosted open models.",
    },
    "ollama": {
        "name": "Ollama", "kind": "local", "needs_key": False, "default_model": None,
        "context": None, "key_url": "https://ollama.com/download", "key_hint": "",
        "blurb": "Runs models on this computer. Private and free, but slower without a GPU.",
    },
}


@dataclass
class ProviderSettings:
    provider: str = "ollama"
    model: str = ""
    keys: Dict[str, str] = field(default_factory=dict)
    ollama_url: str = ""

    @property
    def api_key(self) -> str:
        return self.keys.get(self.provider, "")

    @property
    def spec(self) -> dict:
        return PROVIDERS.get(self.provider, PROVIDERS["ollama"])

    @property
    def ready(self) -> bool:
        """True when the chosen provider has what it needs to run (key + model)."""
        if self.provider not in PROVIDERS:
            return False
        if self.spec["needs_key"] and not self.api_key:
            return False
        return bool(self.model)

    def public(self) -> dict:
        """Safe to send to the browser: keys are never returned, only a hint."""
        return {
            "provider": self.provider,
            "model": self.model,
            "ready": self.ready,
            "ollama_url": self.ollama_url or config.OLLAMA_BASE_URL,
            "providers": [
                {"id": pid, **{k: v for k, v in spec.items()},
                 "has_key": bool(self.keys.get(pid)),
                 "key_preview": _preview(self.keys.get(pid, ""))}
                for pid, spec in PROVIDERS.items()
            ],
        }


def _preview(key: str) -> str:
    return f"…{key[-4:]}" if len(key) >= 8 else ""


_cache: Optional[ProviderSettings] = None


def load() -> ProviderSettings:
    """Current settings. Falls back to config.py (Ollama / USE_GROQ / USE_GEMINI) when nothing is saved."""
    global _cache
    if _cache is not None:
        return _cache
    data = {}
    if SETTINGS_PATH.exists():
        try:
            data = json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
        except Exception as e:
            log.warning("Could not read %s: %s", SETTINGS_PATH, e)
    if data:
        s = ProviderSettings(provider=data.get("provider", "ollama"), model=data.get("model", ""),
                             keys=dict(data.get("keys", {})), ollama_url=data.get("ollama_url", ""))
    elif getattr(config, "USE_GROQ", False) and getattr(config, "GROQ_API_KEY", ""):
        s = ProviderSettings("groq", config.GROQ_MODEL, {"groq": config.GROQ_API_KEY})
    elif getattr(config, "USE_GEMINI", False) and getattr(config, "GEMINI_API_KEY", ""):
        s = ProviderSettings("gemini", "gemini-2.0-flash", {"gemini": config.GEMINI_API_KEY})
    else:
        s = ProviderSettings("ollama", config.OLLAMA_MODEL)
    _cache = s
    return s


def save(s: ProviderSettings) -> None:
    global _cache
    SETTINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
    payload = {"provider": s.provider, "model": s.model, "keys": s.keys, "ollama_url": s.ollama_url}
    tmp = SETTINGS_PATH.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    try:
        os.chmod(tmp, 0o600)
    except OSError:
        pass
    tmp.replace(SETTINGS_PATH)
    _cache = s


def ollama_url(s: Optional[ProviderSettings] = None) -> str:
    s = s or load()
    return (s.ollama_url or config.OLLAMA_BASE_URL).rstrip("/")


# ── live checks: list the models a key / server can use (no tokens spent) ──

_OPENAI_SKIP = ("embedding", "tts", "whisper", "dall-e", "audio", "realtime", "image", "moderation",
                "transcribe", "search", "davinci", "babbage", "computer-use")


async def list_models(provider: str, api_key: str = "", base_url: str = "") -> List[str]:
    """Return the chat models available to this key (raises RuntimeError with a readable message)."""
    timeout = httpx.Timeout(20.0, connect=10.0)
    try:
        if provider == "ollama":
            url = (base_url or config.OLLAMA_BASE_URL).rstrip("/")
            async with httpx.AsyncClient(timeout=timeout) as c:
                r = await c.get(f"{url}/api/tags")
                r.raise_for_status()
            return sorted(m.get("name", "") for m in r.json().get("models", []) if m.get("name"))
        if not api_key:
            raise RuntimeError("Paste an API key first.")
        if provider == "anthropic":
            import anthropic
            client = anthropic.AsyncAnthropic(api_key=api_key, max_retries=1, timeout=20.0)
            try:
                ids = [m.id async for m in client.models.list()]
            except anthropic.AuthenticationError:
                raise RuntimeError("Anthropic rejected this API key. Check that it was copied completely.")
            except anthropic.PermissionDeniedError:
                raise RuntimeError("This Anthropic key does not have permission to use the API.")
            except anthropic.APIConnectionError:
                raise RuntimeError("Could not reach Anthropic. Check the internet connection.")
            return ids
        if provider in ("openai", "groq"):
            url = "https://api.openai.com/v1/models" if provider == "openai" else "https://api.groq.com/openai/v1/models"
            async with httpx.AsyncClient(timeout=timeout) as c:
                r = await c.get(url, headers={"Authorization": f"Bearer {api_key}"})
            if r.status_code in (401, 403):
                raise RuntimeError(f"{PROVIDERS[provider]['name']} rejected this API key.")
            r.raise_for_status()
            ids = [m["id"] for m in r.json().get("data", [])]
            if provider == "openai":
                ids = [i for i in ids if i.startswith(("gpt", "o1", "o3", "o4", "chatgpt")) and not any(x in i for x in _OPENAI_SKIP)]
            else:
                ids = [i for i in ids if "whisper" not in i and "guard" not in i and "tts" not in i]
            return sorted(ids)
        if provider == "gemini":
            async with httpx.AsyncClient(timeout=timeout) as c:
                r = await c.get("https://generativelanguage.googleapis.com/v1beta/models", params={"key": api_key, "pageSize": 200})
            if r.status_code in (400, 401, 403):
                raise RuntimeError("Google rejected this API key.")
            r.raise_for_status()
            return sorted(m["name"].split("/", 1)[-1] for m in r.json().get("models", [])
                          if "generateContent" in m.get("supportedGenerationMethods", []))
    except RuntimeError:
        raise
    except httpx.ConnectError:
        if provider == "ollama":
            raise RuntimeError("Ollama is not running on this computer. Install it from ollama.com and start it.")
        raise RuntimeError("Could not connect. Check the internet connection.")
    except httpx.HTTPStatusError as e:
        raise RuntimeError(f"The provider answered with an error ({e.response.status_code}).")
    except Exception as e:
        raise RuntimeError(f"Could not check the connection: {e}")
    raise RuntimeError(f"Unknown provider: {provider}")
