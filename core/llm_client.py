"""
LLM Client — async wrapper for Ollama's REST API.

Handles:
  - Streaming token generation (for live UI display)
  - Non-streaming generation (for simpler calls)
  - Retry logic with exponential backoff
  - Token counting (word-based approximation)
  - Health check for Ollama connectivity
  - Transparent logging of every request/response
"""

from __future__ import annotations
import httpx
import json
import logging
import asyncio
import time
from typing import AsyncIterator, Optional, Callable

import config

try:
    import google.generativeai as genai
    HAS_GEMINI = True
except ImportError:
    HAS_GEMINI = False

log = logging.getLogger(__name__)


class LLMClient:
    """Async wrapper for the Ollama /api/generate endpoint or Google Gemini API."""

    _thinking_unsupported_models = set()

    def __init__(
        self,
        base_url: str = config.OLLAMA_BASE_URL,
        model: str = config.OLLAMA_MODEL,
        num_ctx: int = config.OLLAMA_NUM_CTX,
        temperature: float = config.OLLAMA_TEMPERATURE,
        timeout: int = config.OLLAMA_REQUEST_TIMEOUT,
    ):
        # Always set temperature — used by both Gemini and Ollama paths
        self.temperature = temperature

        # The provider, key and model come from what the user chose in the app
        # (core/provider_settings.py); config.py is only the first-run fallback.
        from core import provider_settings
        ps = provider_settings.load()
        self.provider = ps.provider
        spec = ps.spec
        self.use_groq = self.provider in ("groq", "openai")      # OpenAI-compatible chat API
        self.use_gemini = self.provider == "gemini"
        self.use_anthropic = self.provider == "anthropic"
        self.timeout = httpx.Timeout(timeout=float(timeout), connect=30.0, read=float(timeout), write=30.0, pool=30.0)

        if self.use_groq:
            self.groq_api_key = ps.api_key
            self.model = ps.model or spec["default_model"] or ""
            self.base_url = ("https://api.openai.com/v1/chat/completions" if self.provider == "openai"
                             else "https://api.groq.com/openai/v1/chat/completions")
            self.num_ctx = spec["context"]
            log.info("Initialized %s API with model %s.", spec["name"], self.model)
        elif self.use_anthropic:
            self.api_key = ps.api_key
            self.model = ps.model or spec["default_model"]
            self.num_ctx = spec["context"]
            log.info("Initialized Anthropic API with model %s.", self.model)
        elif self.use_gemini:
            if not HAS_GEMINI:
                log.warning("google-generativeai is not installed. Falling back to Ollama.")
                self.use_gemini = False
            else:
                genai.configure(api_key=ps.api_key)
                self.model = ps.model or "gemini-2.0-flash"
                self.gemini_model = genai.GenerativeModel(model_name=self.model, system_instruction=None)
                self.num_ctx = spec["context"]
                log.info("Initialized Google Gemini API with model %s.", self.model)

        if not self.use_groq and not self.use_gemini and not self.use_anthropic:
            self.provider = "ollama"
            self.base_url = provider_settings.ollama_url(ps) if ps.provider == "ollama" else base_url.rstrip("/")
            self.model = (ps.model if ps.provider == "ollama" and ps.model else model)
            self.num_ctx = num_ctx
            # Use proper httpx.Timeout with generous connect/read timeouts
            self.timeout = httpx.Timeout(
                timeout=float(timeout),
                connect=30.0,
                read=float(timeout),
                write=30.0,
                pool=30.0,
            )

        # Track usage
        self.total_calls = 0
        self.total_prompt_tokens = 0
        self.total_completion_tokens = 0
        self._logged_delta = False

    # ── Token counting (word-based approximation) ─────────────────────

    @staticmethod
    def count_tokens(text: str) -> int:
        """
        Approximate token count using word-based heuristic.
        Roughly 1 token ≈ 0.75 words for English text / code.
        This avoids needing tiktoken for Ollama models.
        """
        if not text:
            return 0
        # Split by whitespace and punctuation-like boundaries
        words = text.split()
        # Code has more tokens per word due to symbols
        return int(len(words) * 1.3)

    @staticmethod
    def truncate_to_tokens(text: str, max_tokens: int) -> str:
        """Truncate text to approximately max_tokens."""
        words = text.split()
        # Reverse the token approximation: tokens / 1.3 ≈ words
        max_words = int(max_tokens / 1.3)
        if len(words) <= max_words:
            return text
        truncated = " ".join(words[:max_words])
        return truncated + "\n... [truncated]"

    # ── Non-streaming generation ──────────────────────────────────────

    async def generate(
        self,
        prompt: str,
        system: str = "",
        disable_think: bool = False,
    ) -> str:
        """
        Generate a completion. Returns the full response text.
        Internally uses streaming to collect the full response.
        """
        chunks = []
        async for chunk in self.generate_stream(prompt=prompt, system=system, disable_think=disable_think):
            chunks.append(chunk)
        return "".join(chunks)

    async def chat(
        self,
        messages: list[dict],
        system: str = "",
        on_token: Optional[Callable[[str], None]] = None,
        on_thinking: Optional[Callable[[str], None]] = None,
        disable_think: bool = True,
    ) -> str:
        """Multi-turn completion: send a whole conversation, return the reply text.

        `self.last_done_reason` is set afterwards ("stop", "length", ...) so a
        caller can tell when the reply was cut off by the output limit.
        """
        chunks = []
        async for chunk in self.generate_stream(
            prompt="", system=system, on_token=on_token, on_thinking=on_thinking,
            disable_think=disable_think, messages=messages,
        ):
            chunks.append(chunk)
        return "".join(chunks)

    # ── Streaming generation ──────────────────────────────────────────

    async def generate_stream(
        self,
        prompt: str,
        system: str = "",
        on_token: Optional[Callable[[str], None]] = None,
        on_thinking: Optional[Callable[[str], None]] = None,
        stop: Optional[list[str]] = None,
        disable_think: bool = False,
        messages: Optional[list[dict]] = None,
    ) -> AsyncIterator[str]:
        """
        Stream tokens from Ollama as they arrive.

        `messages` (optional): a full multi-turn conversation
        [{"role": "user"|"assistant", "content": ...}, ...]. When given it is
        sent instead of the single `prompt`; `system` is still prepended.
        Yields individual text chunks (content only, not thinking).
        Includes retry logic with exponential backoff.

        Args:
            prompt: The user/task prompt
            system: System prompt (instructions)
            on_token: Optional sync callback for each content token (for UI updates)
            on_thinking: Optional sync callback for each thinking token (for UI updates)
            stop: Optional list of stop sequences
        """
        current_max_tokens = 8192
        attempt = 0
        while True:
            try:
                async for token in self._do_stream(prompt, system, on_token, on_thinking, stop, max_tokens_override=current_max_tokens, disable_think=disable_think, messages=messages):
                    yield token
                return  # Success — exit retry loop
            except (httpx.ConnectError, httpx.ReadTimeout, httpx.WriteTimeout, httpx.PoolTimeout) as e:
                if attempt < config.OLLAMA_MAX_RETRIES - 1:
                    wait = config.OLLAMA_RETRY_BACKOFF * (2 ** attempt)
                    log.warning(
                        "LLM request failed (attempt %d/%d): %s. Retrying in %.1fs...",
                        attempt + 1, config.OLLAMA_MAX_RETRIES, repr(e), wait,
                    )
                    await asyncio.sleep(wait)
                    attempt += 1
                else:
                    log.error("LLM network request failed after %d attempts: %s", config.OLLAMA_MAX_RETRIES, repr(e))
                    if isinstance(e, httpx.ConnectError) and not getattr(self, 'use_groq', False) and not getattr(self, 'use_gemini', False):
                        err_msg = f"Cannot connect to Ollama at {self.base_url}. Make sure Ollama is running (run 'ollama serve' in a terminal)."
                        raise RuntimeError(err_msg)
                    raise
            except httpx.HTTPStatusError as e:
                if e.response.status_code == 413:
                    if current_max_tokens is not None and current_max_tokens > 2048:
                        current_max_tokens = current_max_tokens // 2
                        log.warning("HTTP 413 Payload Too Large. Reducing max_tokens to %d and retrying...", current_max_tokens)
                        continue
                    elif current_max_tokens is not None:
                        current_max_tokens = None
                        log.warning("HTTP 413 Payload Too Large. Stripping max_tokens entirely and retrying...")
                        continue
                    else:
                        # Last resort: truncate the prompt itself to ~50%
                        prompt_tokens = self.count_tokens(prompt)
                        if prompt_tokens > 2000:
                            new_size = prompt_tokens // 2
                            prompt = self.truncate_to_tokens(prompt, new_size)
                            current_max_tokens = 4096  # Reset max_tokens to something small
                            log.warning(
                                "HTTP 413 Payload Too Large even without max_tokens. Truncating prompt from %d to %d tokens and retrying...",
                                prompt_tokens, new_size
                            )
                            continue
                        log.error("HTTP 413 Payload Too Large and prompt is already small (%d tokens). Cannot recover.", prompt_tokens)
                        raise RuntimeError(f"HTTP 413 Payload Too Large and prompt is already small ({prompt_tokens} tokens). Cannot recover.")
                elif e.response.status_code == 429 or e.response.status_code >= 500:
                    # For 429s, allow up to 10 attempts since rate limits (e.g. Tokens per Minute) can take 60s to clear.
                    max_attempts = 10 if e.response.status_code == 429 else config.OLLAMA_MAX_RETRIES

                    if attempt < max_attempts - 1:
                        wait = config.OLLAMA_RETRY_BACKOFF * (2 ** attempt)
                        if e.response.status_code == 429:
                            retry_after = e.response.headers.get("Retry-After")
                            if retry_after and retry_after.replace('.','',1).isdigit():
                                wait = float(retry_after) + 1.0
                            else:
                                wait = max(wait, 20.0) # Wait at least 20s if no header is provided
                        log.warning(
                            "LLM API rate limit or server error (HTTP %d). Attempt %d/%d. Retrying in %.1fs...",
                            e.response.status_code, attempt + 1, max_attempts, wait
                        )
                        await asyncio.sleep(wait)
                        attempt += 1
                    else:
                        log.error("LLM HTTP error failed after %d attempts: %s", max_attempts, repr(e))
                        err_msg = f"Ollama Error ({e.response.status_code}). Details: {e.response.text}"
                        raise RuntimeError(err_msg) from e
                else:
                    # Non-retryable HTTP error (e.g. 400 Bad Request, 404 Not Found)
                    if e.response.status_code == 400 and "does not support thinking" in e.response.text:
                        log.warning("Model %s does not support thinking. Disabling thinking and retrying...", self.model)
                        self.__class__._thinking_unsupported_models.add(self.model)
                        continue

                    err_msg = f"Ollama Error ({e.response.status_code}). "
                    if e.response.status_code == 404:
                        err_msg += f"Model '{self.model}' not found. Please run 'ollama run {self.model}' in a terminal to download it."
                    else:
                        err_msg += f"Details: {e.response.text}"
                    log.error("LLM streaming failed: %s", err_msg)
                    raise RuntimeError(err_msg) from e
            except ValueError as e:
                # If the stream itself returned a JSON error indicating Payload Too Large
                if "Too Large" in str(e):
                    if current_max_tokens is not None and current_max_tokens > 2048:
                        current_max_tokens = current_max_tokens // 2
                        log.warning("Stream API Error: Payload Too Large. Reducing max_tokens to %d and retrying...", current_max_tokens)
                        continue
                    elif current_max_tokens is not None:
                        current_max_tokens = None
                        log.warning("Stream API Error: Payload Too Large. Stripping max_tokens entirely and retrying...")
                        continue
                    else:
                        # Last resort: truncate the prompt itself
                        prompt_tokens = self.count_tokens(prompt)
                        if prompt_tokens > 2000:
                            new_size = prompt_tokens // 2
                            prompt = self.truncate_to_tokens(prompt, new_size)
                            current_max_tokens = 4096
                            log.warning(
                                "Stream API Error: Payload Too Large. Truncating prompt from %d to %d tokens and retrying...",
                                prompt_tokens, new_size
                            )
                            continue
                        log.error("Stream API Error: Payload Too Large and prompt is already small. Cannot recover.")
                        raise
                raise
            except Exception:
                # Other non-retryable errors
                raise

    async def _do_stream(
        self,
        prompt: str,
        system: str,
        on_token: Optional[Callable[[str], None]],
        on_thinking: Optional[Callable[[str], None]] = None,
        stop: Optional[list[str]] = None,
        max_tokens_override: Optional[int] = None,
        disable_think: bool = False,
        messages: Optional[list[dict]] = None,
    ) -> AsyncIterator[str]:
        """Internal streaming implementation (single attempt)."""
        self.last_done_reason = None
        conversation = list(messages) if messages else [{"role": "user", "content": prompt}]
        if messages:
            # For logging/estimates, treat the whole conversation as the prompt.
            prompt = "\n\n".join(str(m.get("content", "")) for m in conversation)
        if self.use_anthropic:
            async for token in self._anthropic_stream(conversation, system, on_token, on_thinking, prompt):
                yield token
            return

        if self.use_groq:
            log.info(
                "LLM request (%s): model=%s, prompt_len=%d, system_len=%d",
                "OpenAI" if self.provider == "openai" else "Groq", self.model, len(prompt), len(system),
            )
            start_time = time.monotonic()

            headers = {
                "Authorization": f"Bearer {self.groq_api_key}",
                "Content-Type": "application/json"
            }
            groq_messages = []
            if system:
                groq_messages.append({"role": "system", "content": system})
            groq_messages.extend(conversation)

            payload = {
                "model": self.model,
                "messages": groq_messages,
                "stream": True,
                "temperature": self.temperature,
            }
            if self.provider == "openai":
                # Newer OpenAI models take max_completion_tokens and only the default temperature.
                payload.pop("temperature", None)
                if max_tokens_override is not None:
                    payload["max_completion_tokens"] = max_tokens_override
            elif max_tokens_override is not None:
                payload["max_tokens"] = max_tokens_override
            if stop:
                payload["stop"] = stop

            prompt_tokens = self.count_tokens(prompt + system)
            completion_tokens = 0

            try:
                async with httpx.AsyncClient(timeout=self.timeout) as client:
                    async with client.stream(
                        "POST",
                        self.base_url,
                        headers=headers,
                        json=payload,
                    ) as resp:
                        try:
                            resp.raise_for_status()
                        except httpx.HTTPStatusError as e:
                            await e.response.aread()
                            raise

                        # If the API returns a JSON error instead of an event stream, it will have a different content type
                        content_type = resp.headers.get("content-type", "")
                        if "application/json" in content_type:
                            body = await resp.aread()
                            log.error("API returned JSON instead of stream: %s", body.decode("utf-8", errors="replace"))
                            raise ValueError(f"API Provider Error: {body.decode('utf-8', errors='replace')}")

                        async for line in resp.aiter_lines():
                            if line.startswith("data: "):
                                data_str = line[6:].strip()
                                if data_str == "[DONE]":
                                    break
                                try:
                                    data = json.loads(data_str)

                                    # Some APIs return stream errors as JSON chunks like {"error": {"message": "..."}}
                                    if "error" in data:
                                        err_msg = data["error"]
                                        if isinstance(err_msg, dict):
                                            err_msg = err_msg.get("message", str(err_msg))
                                        raise ValueError(f"API Provider Stream Error: {err_msg}")

                                    choices = data.get("choices", [])
                                    if choices:
                                        finish_reason = choices[0].get("finish_reason")
                                        if finish_reason:
                                            self.last_done_reason = finish_reason
                                        if finish_reason == "length":
                                            log.warning("LLM output truncated by token limit (finish_reason='length'). Partial output will be used.")
                                            break

                                        delta = choices[0].get("delta", {})
                                        token = delta.get("content", "")

                                        # Handle reasoning tokens from advanced models (DeepSeek, Qwen reasoning, etc)
                                        reasoning = delta.get("reasoning", "") or delta.get("reasoning_content", "") or delta.get("thought", "")
                                        if reasoning:
                                            if on_thinking:
                                                on_thinking(reasoning)
                                            if not token:
                                                # Don't yield reasoning as content
                                                continue

                                        if not token and delta and "role" not in delta and "tool_calls" not in delta:
                                            if not self._logged_delta:
                                                log.warning("Unknown delta format from model %s: %s", self.model, delta)
                                                self._logged_delta = True

                                        if token:
                                            completion_tokens += self.count_tokens(token)
                                            if on_token:
                                                on_token(token)
                                            yield token
                                except json.JSONDecodeError:
                                    continue

                self.total_calls += 1
                self.total_prompt_tokens += prompt_tokens
                self.total_completion_tokens += completion_tokens
                elapsed = time.monotonic() - start_time
                log.info(
                    "LLM response: %d prompt + %d completion tokens (est), %.1fs",
                    prompt_tokens, completion_tokens, elapsed,
                )
            except Exception as e:
                log.error("Groq streaming failed: %s", repr(e))
                raise
            return

        if self.use_gemini:
            # Recreate model with new system instructions if changed
            self.gemini_model = genai.GenerativeModel(
                model_name=self.model,
                system_instruction=system if system else None
            )
            log.info(
                "LLM request (Gemini): model=%s, prompt_len=%d, system_len=%d",
                self.model, len(prompt), len(system),
            )
            start_time = time.monotonic()

            prompt_tokens = 0
            try:
                prompt_tokens = self.count_tokens(prompt + system)
            except Exception:
                pass

            try:
                generation_config_dict = {"temperature": self.temperature}
                if stop:
                    generation_config_dict["stop_sequences"] = stop

                gemini_prompt = prompt
                if messages:
                    gemini_prompt = "\n\n".join(
                        f"{'USER' if m.get('role') == 'user' else 'ASSISTANT'}:\n{m.get('content', '')}"
                        for m in conversation
                    ) + "\n\nASSISTANT:\n"
                response = await self.gemini_model.generate_content_async(
                    gemini_prompt,
                    stream=True,
                    generation_config=genai.types.GenerationConfig(**generation_config_dict)
                )

                completion_tokens = 0
                async for chunk in response:
                    token = chunk.text
                    if token:
                        completion_tokens += self.count_tokens(token)
                        if on_token:
                            on_token(token)
                        yield token

                self.total_calls += 1
                self.total_prompt_tokens += prompt_tokens
                self.total_completion_tokens += completion_tokens
                elapsed = time.monotonic() - start_time
                log.info(
                    "LLM response: %d prompt + %d completion tokens (est), %.1fs",
                    prompt_tokens, completion_tokens, elapsed,
                )
            except Exception as e:
                err_str = str(e)
                if "429" in err_str or "RESOURCE_EXHAUSTED" in err_str or "quota" in err_str.lower():
                    err_msg = (
                        "Gemini API quota exhausted. Your free-tier daily limit has been reached. "
                        "Options: 1) Wait for the quota to reset, 2) Switch to Ollama by setting USE_GEMINI=False in config.py, "
                        "3) Enable billing on your Google AI Studio account."
                    )
                else:
                    err_msg = f"Gemini API error: {err_str}"
                log.error("Gemini streaming failed: %s", err_msg)
                raise RuntimeError(err_msg) from e
            return

        # ── Ollama implementation — uses /api/chat with think:true ──
        ollama_messages = []
        if system:
            ollama_messages.append({"role": "system", "content": system})
        ollama_messages.extend(conversation)

        options = {
            "num_ctx": self.num_ctx,
            "temperature": self.temperature,
        }
        if stop:
            options["stop"] = stop

        # Bypass broken CUDA if configured
        if hasattr(config, "OLLAMA_NUM_GPU"):
            options["num_gpu"] = config.OLLAMA_NUM_GPU

        payload = {
            "model": self.model,
            "messages": ollama_messages,
            "stream": True,
            "options": options,
        }

        if self.model not in self.__class__._thinking_unsupported_models and not disable_think:
            payload["think"] = True

        log.info(
            "LLM request (Ollama): model=%s, prompt_len=%d, system_len=%d",
            self.model, len(prompt), len(system),
        )

        start_time = time.monotonic()

        try:
            async with httpx.AsyncClient(timeout=self.timeout) as client:
                async with client.stream(
                    "POST",
                    f"{self.base_url}/api/chat",
                    json=payload,
                ) as resp:
                    try:
                        resp.raise_for_status()
                    except httpx.HTTPStatusError as e:
                        await e.response.aread()
                        raise
                    async for line in resp.aiter_lines():
                        if not line.strip():
                            continue
                        try:
                            data = json.loads(line)
                            msg = data.get("message", {})

                            # Handle thinking tokens (separate field from content)
                            thinking_token = msg.get("thinking", "")
                            if thinking_token:
                                if on_thinking:
                                    on_thinking(thinking_token)
                                # Don't yield thinking as content

                            # Handle content tokens with <think> tag interception
                            content_token = msg.get("content", "")
                            if content_token:
                                if not getattr(self, "_in_think_block", False):
                                    self._think_buffer = getattr(self, "_think_buffer", "") + content_token
                                    if "<think>" in self._think_buffer:
                                        parts = self._think_buffer.split("<think>", 1)
                                        if parts[0]:
                                            if on_token:
                                                on_token(parts[0])
                                            yield parts[0]
                                        self._in_think_block = True
                                        self._think_buffer = parts[1]
                                        if on_thinking and self._think_buffer:
                                            on_thinking(self._think_buffer)
                                            self._think_buffer = ""
                                    elif len(self._think_buffer) < 7 and "<think>".startswith(self._think_buffer):
                                        pass  # Wait for more tokens to see if it's a <think> tag
                                    else:
                                        if on_token:
                                            on_token(self._think_buffer)
                                        yield self._think_buffer
                                        self._think_buffer = ""
                                else:
                                    self._think_buffer = getattr(self, "_think_buffer", "") + content_token
                                    if "</think>" in self._think_buffer:
                                        parts = self._think_buffer.split("</think>", 1)
                                        if on_thinking and parts[0]:
                                            on_thinking(parts[0])
                                        self._in_think_block = False
                                        self._think_buffer = parts[1]
                                        if self._think_buffer:
                                            if on_token:
                                                on_token(self._think_buffer)
                                            yield self._think_buffer
                                            self._think_buffer = ""
                                    elif len(self._think_buffer) < 8 and "</think>".startswith(self._think_buffer):
                                        pass  # Wait for more tokens
                                    else:
                                        if on_thinking:
                                            on_thinking(self._think_buffer)
                                        self._think_buffer = ""

                            if data.get("done", False):
                                self.last_done_reason = data.get("done_reason")
                                self.total_calls += 1
                                prompt_tokens = data.get("prompt_eval_count", 0)
                                completion_tokens = data.get("eval_count", 0)
                                self.total_prompt_tokens += prompt_tokens
                                self.total_completion_tokens += completion_tokens
                                elapsed = time.monotonic() - start_time
                                log.info(
                                    "LLM response: %d prompt + %d completion tokens, %.1fs",
                                    prompt_tokens, completion_tokens, elapsed,
                                )
                                return
                        except json.JSONDecodeError:
                            continue

        except Exception:
            # Let generate_stream handle the errors and retries
            raise

    # ── Anthropic (official SDK) ──────────────────────────────────────

    async def _anthropic_stream(self, conversation, system, on_token, on_thinking, prompt) -> AsyncIterator[str]:
        """Stream a Claude reply with the official `anthropic` SDK.

        Thinking stays on (Claude Opus 5.5 always thinks; effort controls depth).
        Refusals and auth/rate errors become readable RuntimeErrors for the UI.
        """
        import anthropic

        log.info("LLM request (Anthropic): model=%s, prompt_len=%d, system_len=%d",
                 self.model, len(prompt), len(system or ""))
        start = time.monotonic()
        client = anthropic.AsyncAnthropic(api_key=self.api_key, max_retries=3, timeout=600.0)
        params = {
            "model": self.model,
            "max_tokens": 32000,
            "messages": [{"role": m["role"], "content": m["content"]} for m in conversation],
        }
        if system:
            params["system"] = system
        if self.model.startswith(("claude-opus-5", "claude-fable", "claude-sonnet-5", "claude-haiku-5")):
            params["output_config"] = {"effort": "high"}   # coding responds well to higher effort
        try:
            async with client.messages.stream(**params) as stream:
                async for event in stream:
                    if event.type == "content_block_delta":
                        if event.delta.type == "text_delta" and event.delta.text:
                            if on_token:
                                on_token(event.delta.text)
                            yield event.delta.text
                        elif event.delta.type == "thinking_delta" and on_thinking and event.delta.thinking:
                            on_thinking(event.delta.thinking)
                final = await stream.get_final_message()
        except anthropic.AuthenticationError:
            raise RuntimeError("Anthropic rejected the API key. Open Settings and paste a valid key.")
        except anthropic.PermissionDeniedError:
            raise RuntimeError("This Anthropic API key is not allowed to use this model.")
        except anthropic.NotFoundError:
            raise RuntimeError(f"Model '{self.model}' is not available for this key. Pick another model in Settings.")
        except anthropic.RateLimitError:
            raise RuntimeError("Anthropic rate limit reached. Wait a minute and try again.")
        except anthropic.APIConnectionError:
            raise RuntimeError("Could not reach Anthropic. Check the internet connection.")

        if final.stop_reason == "refusal":
            raise RuntimeError("Claude declined this request.")
        self.last_done_reason = "length" if final.stop_reason == "max_tokens" else "stop"
        usage = final.usage
        self.total_calls += 1
        self.total_prompt_tokens += usage.input_tokens or 0
        self.total_completion_tokens += usage.output_tokens or 0
        log.info("LLM response: %d prompt + %d completion tokens, %.1fs",
                 usage.input_tokens or 0, usage.output_tokens or 0, time.monotonic() - start)

    # ── Health check ──────────────────────────────────────────────────

    async def health_check(self) -> dict:
        """
        Is the chosen model usable? For cloud providers that means a key and a
        model are set (no paid call is made); for Ollama the server is checked.
        """
        if self.provider != "ollama":
            from core import provider_settings
            ps = provider_settings.load()
            has_key = bool(ps.api_key)
            return {
                "ollama_running": has_key,          # kept for older UI code: "the model backend is usable"
                "model_available": bool(self.model),
                "model_name": self.model,
                "llm_provider": self.provider,
                "configured": has_key and bool(self.model),
                "error": None if has_key and self.model else ("No API key yet — add one in Settings." if not has_key else "Pick a model in Settings."),
            }

        result = {
            "ollama_running": False,
            "model_available": False,
            "model_name": self.model,
            "llm_provider": "ollama",
            "error": None,
        }
        try:
            async with httpx.AsyncClient(timeout=httpx.Timeout(10.0)) as client:
                resp = await client.get(f"{self.base_url}/api/tags")
                resp.raise_for_status()
                result["ollama_running"] = True

                models = resp.json().get("models", [])
                model_names = [m.get("name", "") for m in models]
                # Check if our model (or a variant like "llama3.2:3b") is available
                base_name = self.model.split(":")[0]
                result["model_available"] = any(
                    base_name in name for name in model_names
                )
                if not result["model_available"]:
                    result["error"] = (
                        f"Model '{self.model}' not found. "
                        f"Available: {', '.join(model_names[:5])}. "
                        f"Run: ollama pull {self.model}"
                    )
        except httpx.ConnectError:
            result["error"] = (
                f"Cannot connect to Ollama at {self.base_url}. "
                "Start it with: ollama serve"
            )
        except Exception as e:
            result["error"] = f"Health check failed: {e}"

        return result

    def get_usage(self) -> dict:
        """Return cumulative usage statistics."""
        return {
            "total_calls": self.total_calls,
            "total_prompt_tokens": self.total_prompt_tokens,
            "total_completion_tokens": self.total_completion_tokens,
            "total_tokens": self.total_prompt_tokens + self.total_completion_tokens,
        }
