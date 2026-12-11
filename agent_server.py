"""Google Antigravity SDK Generative UI backend for Catalyst Summit 2027.

4-stage production GenUI pattern optimized for low latency (~2-5s) and 1 API call/click:
  1. Deterministic role-scoped narrowing (`data_helpers.py`, <5ms, ~2KB packet)
  2. Pre-warmed zero-history Antigravity Agent (`model` unset -> SDK default, `ThinkingLevel.LOW`,
     unused coding tools stripped via `CapabilitiesConfig`, native Pydantic `response_schema`)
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


class ComponentSelection(BaseModel):
    type: str = Field(description="Exact component ID from the 13 registered components")
    title: str = Field(description="Short contextual card title (3-6 words)")
    recordIds: list[str] = Field(default_factory=list, description="Matching short IDs from the provided data")


class WorkspaceManifest(BaseModel):
    summary: str = Field(description="Crisp 1-2 sentence bottom-line answer using exact numbers from the data")
    components: list[ComponentSelection] = Field(min_length=2, max_length=4)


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
- Pick 2 to 4 distinct components tailored specifically to the question (never dump all 13).
- Respect the employee's scope (`vp_sponsor` = `all`; others = `assigned`).
- Keep `summary` under 35 words with exact numbers from the data.
- Put matching short IDs in `recordIds` (e.g. `["vp_sponsor","rachel","brian"]` for PeopleFinder, `["file_travel_policy"]` for DocumentWorkspace).
- Do NOT call any tools; answer directly in one turn matching the JSON schema.
""".strip()


class AssembleRequest(BaseModel):
    person_id: str
    question: str = Field(min_length=1, max_length=1000)


class StandbyAgentPool:
    """Keeps 1 fresh zero-history Antigravity Agent pre-warmed in the background.

    Gives 0ms cold-start latency AND 0 bytes of accumulated history (no token snowballing,
    no cross-role bleed, and no timeouts after multiple clicks).
    """

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._standby: Any = None
        self._standby_key: str | None = None
        self._warming: asyncio.Task[None] | None = None

    def _build_endpoint(self) -> Any:
        opts_kwargs: dict[str, Any] = {}
        thinking_enum = getattr(types, "ThinkingLevel", None)
        low_level = getattr(thinking_enum, "LOW", None) if thinking_enum else None
        if low_level is not None:
            opts_kwargs["thinking_level"] = low_level
        if hasattr(types, "GeminiModelOptions"):
            try:
                opts = types.GeminiModelOptions(**opts_kwargs, max_output_tokens=512)
                return GeminiAPIEndpoint(options=opts)
            except Exception:
                try:
                    opts = types.GeminiModelOptions(**opts_kwargs)
                    return GeminiAPIEndpoint(options=opts)
                except Exception:
                    return None
        return None

    def _build_retry_config(self) -> Any:
        try:
            return types.RetryConfig(
                api_retry=types.ModelAPIRetryConfig(max_retries=1, initial_sleep_duration_ms=400),
                model_output_retry=types.ModelOutputRetryConfig(max_retries=1),
            )
        except Exception:
            return None

    def _build_capabilities(self) -> Any:
        if not hasattr(types, "CapabilitiesConfig"):
            return None
        try:
            finish_tool = getattr(getattr(types, "BuiltinTools", None), "FINISH", None)
            enabled = [finish_tool] if finish_tool is not None else []
            return types.CapabilitiesConfig(enabled_tools=enabled, enable_subagents=False)
        except Exception:
            try:
                return types.CapabilitiesConfig(enable_subagents=False)
            except Exception:
                return None

    def _build_config(self, api_key: str) -> Any:
        kwargs: dict[str, Any] = {
            "api_key": api_key,
            "system_instructions": SYSTEM_INSTRUCTIONS,
            "response_schema": WorkspaceManifest,
            # IMPORTANT: Leave `model` unset so the SDK automatically uses its default model.
            "policies": [policy.deny_all(), policy.allow("finish")],
        }
        endpoint = self._build_endpoint()
        if endpoint is not None:
            kwargs["endpoint"] = endpoint
        retry_cfg = self._build_retry_config()
        if retry_cfg is not None:
            kwargs["retry_config"] = retry_cfg
        caps = self._build_capabilities()
        if caps is not None:
            kwargs["capabilities"] = caps
        if hasattr(types, "BudgetConfig"):
            kwargs["budget_config"] = types.BudgetConfig(max_model_calls=2, max_tool_calls=1)
        return LocalAgentConfig(**kwargs)

    async def _close_agent(self, agent: Any) -> None:
        if agent is not None:
            try:
                await agent.__aexit__(None, None, None)
            except Exception:
                pass

    async def _warm_one(self, api_key: str) -> None:
        if not ANTIGRAVITY_AVAILABLE or not api_key:
            return
        try:
            config = self._build_config(api_key)
            agent = Agent(config)
            await agent.__aenter__()
            async with self._lock:
                if self._standby is None:
                    self._standby = agent
                    self._standby_key = api_key
                else:
                    await self._close_agent(agent)
        except Exception:
            pass

    def schedule_warm(self, api_key: str) -> None:
        if not ANTIGRAVITY_AVAILABLE or not api_key:
            return
        if self._warming is None or self._warming.done():
            self._warming = asyncio.create_task(self._warm_one(api_key))

    async def shutdown(self) -> None:
        if self._warming and not self._warming.done():
            self._warming.cancel()
        async with self._lock:
            await self._close_agent(self._standby)
            self._standby = None

    async def run(self, api_key: str, prompt: str) -> dict[str, Any]:
        # Wait briefly if a background warm-up is almost finished
        if self._warming and not self._warming.done():
            try:
                await asyncio.wait_for(asyncio.shield(self._warming), timeout=3.0)
            except Exception:
                pass

        agent = None
        async with self._lock:
            if self._standby is not None and self._standby_key == api_key:
                agent = self._standby
                self._standby = None
                self._standby_key = None

        if agent is None:
            config = self._build_config(api_key)
            agent = Agent(config)
            await agent.__aenter__()

        try:
            response = await asyncio.wait_for(agent.chat(prompt), timeout=35.0)
            data = None
            if hasattr(response, "structured_output"):
                try:
                    data = await asyncio.wait_for(response.structured_output(), timeout=10.0)
                except Exception:
                    data = None
            if isinstance(data, dict) and data.get("components"):
                return data
            raw_text = await asyncio.wait_for(response.text(), timeout=10.0)
            return _extract_json(raw_text)
        finally:
            # Close used agent and immediately warm a fresh zero-history standby in background
            asyncio.create_task(self._close_agent(agent))
            self.schedule_warm(api_key)


pool = StandbyAgentPool()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    key = (os.environ.get("GEMINI_API_KEY") or "").strip()
    if key:
        pool.schedule_warm(key)
    yield
    await pool.shutdown()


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


def _classify_error(exc: Exception) -> HTTPException:
    msg = str(exc)
    low = msg.lower()
    if "429" in msg or "quota" in low or "resource_exhausted" in low or "rate limit" in low:
        return HTTPException(
            status_code=429,
            detail="Gemini API rate limit or free-tier quota reached. Wait 30–60 seconds or switch to a key in a new Google AI Studio project.",
        )
    if isinstance(exc, asyncio.TimeoutError) or "timeout" in low:
        return HTTPException(
            status_code=504,
            detail="The Antigravity agent took too long to respond. Please try clicking Ask again.",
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

    prompt = (
        f"Employee: {narrowed['role']['display_name']} ({body.person_id}, scope={narrowed['scope']})\n"
        f"Question: {body.question.strip()}\n"
        f"Data: {json.dumps(narrowed['context'], separators=(',', ':'))}"
    )

    layout_start = time.perf_counter()
    try:
        raw_manifest = await pool.run(api_key, prompt)
    except HTTPException:
        raise
    except Exception as exc:
        raise _classify_error(exc) from exc
    layout_ms = round((time.perf_counter() - layout_start) * 1000)

    hydrated, hydrate_ms = validate_and_hydrate_manifest(raw_manifest, body.person_id)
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


if __name__ == "__main__":
    port = int(os.environ.get("AGENT_PORT", "8090"))
    uvicorn.run("agent_server:app", host="127.0.0.1", port=port, reload=False)
