"""Google Antigravity SDK Generative UI backend for Catalyst Summit 2027.

4-stage production GenUI pattern optimized for low latency (~1-2s) and 1 API call/click:
  1. Deterministic role-scoped narrowing (`data_helpers.py`, <5ms, ~2-4KB packet)
  2. Single-task pre-warmed zero-history Antigravity Agent (`gemini-3.5-flash-lite` default,
     `ThinkingLevel.LOW`, `policies=[deny_all, allow("finish")]`)
  3. Compact JSON layout manifest (2-4 registered components + short record IDs)
  4. Server-side validation & pass-through hydration (`validate_and_hydrate_manifest`)
"""

from __future__ import annotations

import asyncio
import json
import os
import re
import time
from contextlib import asynccontextmanager
from typing import Any

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from data_helpers import REGISTERED_COMPONENTS, get_role_context, validate_and_hydrate_manifest

try:
    from google.antigravity import Agent, GeminiAPIEndpoint, LocalAgentConfig, types
    from google.antigravity.hooks import policy

    ANTIGRAVITY_AVAILABLE = True
    ANTIGRAVITY_IMPORT_ERROR = None
except Exception as exc:  # pragma: no cover - surfaced via /health
    ANTIGRAVITY_AVAILABLE = False
    ANTIGRAVITY_IMPORT_ERROR = str(exc)


SYSTEM_INSTRUCTIONS = """
You are the Catalyst Summit 2027 Generative UI layout brain.
Given an employee's role, narrowed data, and question, pick 2 to 4 UI components and write a crisp 1-2 sentence bottom-line summary.

REGISTERED COMPONENTS (exact `type` values):
- StatusAttention: overall status, urgent risks, deadlines, pending approvals.
- PerformanceMonitor: registration pace, sponsorship revenue, app readiness, KPI targets.
- AllocationExplorer: budget spent, committed, remaining headroom, category balances, $15k reserve floor.
- ScenarioBuilder: trade-off simulator comparing pending investments ($18k livestream, $14k overflow, $6k ads, $3.5k QA, $2.2k flight).
- OutcomeForecaster: marketing ad-spend vs registration growth simulator ($42 CPA, 1,200 goal).
- PackageConfigurator: Gold sponsorship package builder (extra VIP passes, push swap, stage mention).
- SchedulePlanner: app release recovery timeline (internal fix vs $3.5k rush QA contractor for May 6 freeze).
- GovernancePathway: Tier 1/2/3 or sponsor approval rules, required co-approvers, documentation checklist.
- WorkflowTracker: work items, bugs (APP-104), missing speaker bios/headshots, owners, milestones.
- ResourceExplorer: authorized files, brand kit, schedule feeds, outdated-file flags.
- DocumentWorkspace: read/cite passages from authorized docs (travel policy, QA report, campaign report, sponsor guide).
- PeopleFinder: team directory for owners, approvers, co-approvers, and contacts (IDs: rachel, brian, tessa, andre, chloe, samira, vp_sponsor, cfo).
- ActionComposer: draft Tier-2 Decision Records, Tier-3 Trade-Off Memos, Sponsor Counteroffers, Speaker Follow-ups.

RULES:
- Return ONLY a single valid JSON object. No markdown fences, no commentary.
- Pick 2 to 4 distinct components tailored specifically to the question (never dump all 13).
- Respect the employee's scope (`vp_sponsor` = `all`; others = `assigned`).
- Keep `summary` under 35 words with exact numbers from the data.
- Put matching short IDs in `recordIds` (e.g. `["vp_sponsor","rachel","brian"]` for PeopleFinder, `["file_travel_policy"]` for DocumentWorkspace).
- Do NOT call any tools; reply directly with JSON in this exact shape:
{"summary":"...","components":[{"type":"...","title":"...","recordIds":[]}]}
""".strip()


DEFAULT_MODEL = "gemini-3.5-flash-lite"


DOC_CHAT_INSTRUCTIONS = """
You are a concise, grounded document assistant for Catalyst Summit 2027.
Answer the employee's question using ONLY the provided document excerpt.
Never invent facts, names, dates, or numbers not present in the excerpt.
If the employee asks what is in the file or for a summary, summarize the excerpt clearly in 1-3 short sentences.
If the requested detail is not in the excerpt, briefly say what the excerpt covers and note that the requested detail isn't in this excerpt.
Do NOT call any tools; reply in plain text under 65 words.
""".strip()


class AssembleRequest(BaseModel):
    person_id: str
    question: str = Field(min_length=1, max_length=1000)


class DocChatRequest(BaseModel):
    document_title: str = Field(min_length=1, max_length=200)
    document_content: str = Field(min_length=1, max_length=12000)
    question: str = Field(min_length=1, max_length=1000)


class StandbyAgentWorker:
    """Dedicated single-task background worker that always keeps 1 fresh zero-history Agent warm.

    Entering and exiting `async with Agent(config)` inside the same task avoids anyio
    cross-task cancel-scope errors while giving 0ms cold start and 0 bytes of stale history.
    """

    def __init__(self, system_instructions: str) -> None:
        self._system_instructions = system_instructions
        self._queue: asyncio.Queue[tuple[str, str, asyncio.Future[str]]] = asyncio.Queue()
        self._task: asyncio.Task[None] | None = None
        self._current_key: str | None = None

    def _build_endpoint(self) -> Any:
        thinking_enum = getattr(types, "ThinkingLevel", None)
        low_level = getattr(thinking_enum, "LOW", None) if thinking_enum else None
        if low_level is not None and hasattr(types, "GeminiModelOptions"):
            try:
                opts = types.GeminiModelOptions(thinking_level=low_level)
                return GeminiAPIEndpoint(options=opts)
            except Exception:
                return None
        return None

    def _build_retry_config(self) -> Any:
        try:
            return types.RetryConfig(
                api_retry=types.ModelAPIRetryConfig(max_retries=2, initial_sleep_duration_ms=700),
                model_output_retry=types.ModelOutputRetryConfig(max_retries=1),
            )
        except Exception:
            return None

    def _build_config(self, api_key: str) -> Any:
        model_name = (os.environ.get("GEMINI_MODEL") or DEFAULT_MODEL).strip()
        kwargs: dict[str, Any] = {
            "api_key": api_key,
            "system_instructions": self._system_instructions,
            "policies": [policy.deny_all(), policy.allow("finish")],
        }
        if model_name:
            kwargs["model"] = model_name
        endpoint = self._build_endpoint()
        if endpoint is not None:
            kwargs["endpoint"] = endpoint
        retry_cfg = self._build_retry_config()
        if retry_cfg is not None:
            kwargs["retry_config"] = retry_cfg
        if hasattr(types, "BudgetConfig"):
            kwargs["budget_config"] = types.BudgetConfig(max_model_calls=2, max_tool_calls=1)
        return LocalAgentConfig(**kwargs)

    async def _worker_loop(self, initial_key: str) -> None:
        key = initial_key
        while True:
            config = self._build_config(key)
            try:
                async with Agent(config) as agent:
                    req_key, prompt, fut = await self._queue.get()
                    if req_key != key:
                        # API key changed at runtime; re-queue on a fresh agent with the new key
                        key = req_key
                        await self._queue.put((req_key, prompt, fut))
                        continue
                    if fut.cancelled():
                        continue
                    try:
                        response = await asyncio.wait_for(agent.chat(prompt), timeout=35.0)
                        text = await asyncio.wait_for(response.text(), timeout=20.0)
                        if not fut.done():
                            fut.set_result(text)
                    except BaseException as exc:
                        if isinstance(exc, asyncio.CancelledError) and fut.cancelled():
                            raise
                        if not fut.done():
                            fut.set_exception(exc if isinstance(exc, Exception) else RuntimeError(str(exc)))
            except asyncio.CancelledError:
                return
            except Exception as exc:
                # If agent startup itself fails, fail the next queued request cleanly instead of looping silently
                try:
                    req_key, _prompt, fut = await asyncio.wait_for(self._queue.get(), timeout=2.0)
                    key = req_key
                    if not fut.done():
                        fut.set_exception(exc)
                except asyncio.TimeoutError:
                    await asyncio.sleep(1.0)

    def start(self, api_key: str) -> None:
        if not ANTIGRAVITY_AVAILABLE or not api_key:
            return
        if self._task is None or self._task.done():
            self._current_key = api_key
            self._task = asyncio.create_task(self._worker_loop(api_key))

    async def shutdown(self) -> None:
        if self._task and not self._task.done():
            self._task.cancel()
            try:
                await self._task
            except Exception:
                pass
            self._task = None

    async def run_text(self, api_key: str, prompt: str) -> str:
        self.start(api_key)
        loop = asyncio.get_running_loop()
        fut: asyncio.Future[str] = loop.create_future()
        await self._queue.put((api_key, prompt, fut))
        return await asyncio.wait_for(fut, timeout=45.0)

    async def run(self, api_key: str, prompt: str) -> dict[str, Any]:
        raw_text = await self.run_text(api_key, prompt)
        return _extract_json(raw_text)


worker = StandbyAgentWorker(SYSTEM_INSTRUCTIONS)
doc_worker = StandbyAgentWorker(DOC_CHAT_INSTRUCTIONS)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if key:
        worker.start(key)
    yield
    await worker.shutdown()
    await doc_worker.shutdown()


app = FastAPI(title="Catalyst Summit Antigravity Agent", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def _extract_json(raw_text: str) -> dict[str, Any]:
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    match = re.search(r"\{[\s\S]*\}", cleaned)
    if not match:
        raise ValueError(f"Model did not return JSON: {cleaned[:240]}")
    return json.loads(match.group(0))


def _classify_error(exc: BaseException) -> HTTPException:
    msg = str(exc)
    low = msg.lower()
    if "429" in msg or "quota" in low or "resource_exhausted" in low or "rate limit" in low:
        return HTTPException(
            status_code=429,
            detail="Gemini API rate limit or free-tier quota reached. Wait 30–60 seconds or switch to a key in a new Google AI Studio project.",
        )
    if "503" in msg or "unavailable" in low or "high demand" in low:
        return HTTPException(
            status_code=503,
            detail="Gemini is briefly experiencing high demand (503). Wait 10–15 seconds and click Ask again.",
        )
    if isinstance(exc, (asyncio.TimeoutError, TimeoutError)) or "timeout" in low:
        return HTTPException(
            status_code=504,
            detail="The Antigravity agent took too long to respond. Please click Ask again.",
        )
    if "api key" in low or "unauthenticated" in low or "401" in msg or "403" in msg:
        return HTTPException(
            status_code=401,
            detail="GEMINI_API_KEY was rejected. Check your key in Replit Secrets.",
        )
    return HTTPException(status_code=502, detail=f"Antigravity agent error: {msg[:300]}")


@app.get("/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "connected": ANTIGRAVITY_AVAILABLE and bool(os.environ.get("GEMINI_API_KEY")),
        "sdkInstalled": ANTIGRAVITY_AVAILABLE,
        "hasApiKey": bool(os.environ.get("GEMINI_API_KEY")),
        "model": (os.environ.get("GEMINI_MODEL") or DEFAULT_MODEL).strip(),
        "importError": ANTIGRAVITY_IMPORT_ERROR,
        "registeredCount": len(REGISTERED_COMPONENTS),
    }


@app.post("/assemble")
async def assemble(body: AssembleRequest) -> dict[str, Any]:
    total_start = time.perf_counter()

    if not ANTIGRAVITY_AVAILABLE:
        raise HTTPException(
            status_code=503,
            detail=f"google-antigravity SDK is not installed yet ({ANTIGRAVITY_IMPORT_ERROR}).",
        )

    api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="GEMINI_API_KEY is not set. Add your key in Replit Secrets to activate live Generative UI.",
        )

    try:
        narrowed = get_role_context(body.person_id, body.question)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Data narrowing error: {exc}") from exc

    prompt = (
        f"Employee: {narrowed['role']['display_name']} ({body.person_id}, scope={narrowed['scope']})\n"
        f"Question: {body.question.strip()}\n"
        f"Data: {json.dumps(narrowed['context'], separators=(',', ':'))}"
    )

    layout_start = time.perf_counter()
    try:
        raw_manifest = await worker.run(api_key, prompt)
    except HTTPException:
        raise
    except BaseException as exc:
        raise _classify_error(exc) from exc
    layout_ms = round((time.perf_counter() - layout_start) * 1000)

    try:
        hydrated, hydrate_ms = validate_and_hydrate_manifest(raw_manifest, body.person_id)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Manifest validation error: {exc}") from exc

    total_ms = round((time.perf_counter() - total_start) * 1000)

    return {
        "connected": True,
        "mode": "fast",
        "summary": hydrated["summary"],
        "filesScanned": narrowed["filesScanned"],
        "components": hydrated["components"],
        "timings": {
            "retrieveMs": narrowed["retrieveMs"],
            "layoutMs": layout_ms,
            "hydrateMs": hydrate_ms,
            "totalMs": total_ms,
        },
    }


@app.post("/doc-chat")
async def doc_chat(body: DocChatRequest) -> dict[str, Any]:
    start = time.perf_counter()
    if not ANTIGRAVITY_AVAILABLE:
        return {"connected": False, "reason": "SDK not installed"}

    api_key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if not api_key:
        return {"connected": False, "reason": "GEMINI_API_KEY not set"}

    prompt = (
        f"Document: {body.document_title}\n"
        f"Excerpt:\n{body.document_content.strip()}\n\n"
        f"Employee question: {body.question.strip()}"
    )
    try:
        answer = (await doc_worker.run_text(api_key, prompt)).strip()
    except BaseException as exc:
        raise _classify_error(exc) from exc

    return {
        "connected": True,
        "answer": answer,
        "source": body.document_title,
        "latencyMs": round((time.perf_counter() - start) * 1000),
    }


if __name__ == "__main__":
    port = int(os.environ.get("AGENT_PORT", "8090"))
    uvicorn.run("agent_server:app", host="127.0.0.1", port=port, reload=False)
