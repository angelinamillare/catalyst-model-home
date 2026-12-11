"""Google Antigravity SDK Generative UI backend for Catalyst Summit 2027.

Demonstrates the 4-stage production GenUI pattern:
  1. Narrow authorized data deterministically in Python (`data_helpers.py`, <5ms)
  2. Warm Antigravity SDK agent (`model` unset -> SDK default, `ThinkingLevel.LOW`, fail-fast retries)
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
from typing import Any, Literal

import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from data_helpers import DATA_DIR, REGISTERED_COMPONENTS, get_role_context, validate_and_hydrate_manifest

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
Given an employee's role, authorized data context, and question, choose 2 to 4 UI components that best let them understand, decide, and act.

=== REGISTERED COMPONENTS (use exact `type` strings) ===
1. StatusAttention — overall status, urgent risks, deadlines, and pending approvals needing attention.
2. PerformanceMonitor — registration pace, sponsorship revenue progress, app readiness, and KPI targets.
3. AllocationExplorer — budget spent, committed, remaining headroom, category balances, and $15k protected reserve floor.
4. ScenarioBuilder — interactive trade-off simulator for selecting/comparing pending investment requests ($18k livestream, $14k overflow, $6k ads, $3.5k QA, $2.2k intl flight).
5. OutcomeForecaster — marketing ad-spend vs. registration growth simulator ($42 CPA, 1,200 registration goal).
6. PackageConfigurator — interactive Gold sponsorship package builder (extra VIP passes, push notification swap, stage mention + approval rules).
7. SchedulePlanner — interactive app release recovery timeline comparing internal fix vs. $3,500 rush QA contractor against the May 6 freeze.
8. GovernancePathway — policy validator showing Tier 1/2/3 or sponsor approval rules, required co-approvers, and documentation checklists.
9. WorkflowTracker — filterable work items, bugs (APP-104, etc.), missing speaker bios/headshots, owners, and milestone dependencies.
10. ResourceExplorer — authorized files, brand kit, schedule feeds, outdated-file warnings, and document search.
11. DocumentWorkspace — read and cite exact passages from authorized documents (travel policy, QA report, campaign report, sponsor guide, speaker requirements).
12. PeopleFinder — team directory for finding owners, approvers, co-approvers, and contact details (use valid IDs from directory: rachel, brian, tessa, andre, chloe, samira, vp_sponsor, cfo).
13. ActionComposer — ready-to-copy draft composer for Tier-2 Decision Records, Tier-3 Trade-Off Memos, Sponsor Counteroffers, and Speaker Follow-ups.

=== RULES ===
- Return ONLY a single valid JSON object. No markdown code fences, no preamble, no trailing commentary.
- Pick 2 to 4 components (never dump all 13). Make sure different questions for the same role produce tailored component combinations.
- Strictly respect the employee's scope (`vp_sponsor` = `all`; all other roles = `assigned`). Never reveal or reference unauthorized department budgets or files.
- Keep `summary` crisp: 1-2 sentences, bottom-line first, using exact numbers from the provided data.
- Put matching short IDs in `recordIds` (e.g. `["vp_sponsor", "rachel", "brian"]` for `PeopleFinder`, or `["file_travel_policy"]` for `DocumentWorkspace`).

=== OUTPUT JSON SHAPE ===
{
  "summary": "Bottom-line 1-2 sentence answer grounded in the data.",
  "filesScanned": ["data/budget_and_ledger.json"],
  "components": [
    {
      "type": "ComponentTypeFromListAbove",
      "title": "Short contextual card title",
      "recordIds": ["optional_short_id"],
      "props": {}
    }
  ]
}
""".strip()


class AssembleRequest(BaseModel):
    person_id: str
    question: str = Field(min_length=1, max_length=1000)
    mode: Literal["fast", "deep_dive"] = "fast"


class WarmAgentRuntime:
    """Keeps one Antigravity Agent warm per mode with a lock and clean recycle for turn isolation."""

    def __init__(self) -> None:
        self._lock = asyncio.Lock()
        self._fast_agent: Any = None
        self._fast_api_key: str | None = None
        self._fast_turns = 0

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
                api_retry=types.ModelAPIRetryConfig(
                    max_retries=1,
                    initial_sleep_duration_ms=400,
                ),
                model_output_retry=types.ModelOutputRetryConfig(max_retries=1),
            )
        except Exception:
            return None

    def _build_config(self, api_key: str, mode: Literal["fast", "deep_dive"]) -> Any:
        kwargs: dict[str, Any] = {
            "api_key": api_key,
            "system_instructions": SYSTEM_INSTRUCTIONS,
            # IMPORTANT: Leave `model` unset so the SDK automatically uses its default model.
        }
        endpoint = self._build_endpoint()
        if endpoint is not None:
            kwargs["endpoint"] = endpoint

        retry_cfg = self._build_retry_config()
        if retry_cfg is not None:
            kwargs["retry_config"] = retry_cfg

        if mode == "fast":
            kwargs["policies"] = [policy.deny_all(), policy.allow("finish")]
            if hasattr(types, "BudgetConfig"):
                kwargs["budget_config"] = types.BudgetConfig(max_model_calls=2, max_tool_calls=1)
        else:
            kwargs["workspaces"] = [str(DATA_DIR.parent)]
            kwargs["policies"] = [
                policy.deny_all(),
                policy.allow("view_file"),
                policy.allow("list_directory"),
                policy.allow("finish"),
            ]
            if hasattr(types, "BudgetConfig"):
                kwargs["budget_config"] = types.BudgetConfig(max_model_calls=4, max_tool_calls=3)

        return LocalAgentConfig(**kwargs)

    async def _close_fast(self) -> None:
        if self._fast_agent is not None:
            try:
                await self._fast_agent.__aexit__(None, None, None)
            except Exception:
                pass
            self._fast_agent = None
            self._fast_turns = 0

    async def shutdown(self) -> None:
        async with self._lock:
            await self._close_fast()

    async def run(self, api_key: str, prompt: str, mode: Literal["fast", "deep_dive"]) -> str:
        async with self._lock:
            if mode == "deep_dive":
                config = self._build_config(api_key, "deep_dive")
                async with Agent(config) as agent:
                    resp = await asyncio.wait_for(agent.chat(prompt), timeout=45.0)
                    return await asyncio.wait_for(resp.text(), timeout=15.0)

            # Fast mode: reuse warm harness, recycling cleanly every 6 turns or on key change
            if self._fast_agent is None or self._fast_api_key != api_key or self._fast_turns >= 6:
                await self._close_fast()
                config = self._build_config(api_key, "fast")
                agent = Agent(config)
                await agent.__aenter__()
                self._fast_agent = agent
                self._fast_api_key = api_key
                self._fast_turns = 0

            try:
                resp = await asyncio.wait_for(self._fast_agent.chat(prompt), timeout=40.0)
                text = await asyncio.wait_for(resp.text(), timeout=15.0)
                self._fast_turns += 1
                return text
            except Exception:
                await self._close_fast()
                raise


runtime = WarmAgentRuntime()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    yield
    await runtime.shutdown()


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
            detail="The Antigravity agent took too long to respond. Try Quickcast mode or a shorter question.",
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

    if body.mode == "fast":
        prompt = (
            "Treat this as a brand-new standalone request (ignore any prior turns).\n\n"
            f"Employee: {narrowed['role']['display_name']} ({body.person_id}, scope={narrowed['scope']})\n"
            f"Question: {body.question.strip()}\n\n"
            f"Authorized narrowed data packet (from {', '.join(narrowed['filesScanned'])}):\n"
            f"{json.dumps(narrowed['context'], separators=(',', ':'))}\n\n"
            "Return ONLY the JSON manifest selecting 2-4 components."
        )
    else:
        prompt = (
            "Treat this as a brand-new standalone request.\n\n"
            f"Employee: {narrowed['role']['display_name']} ({body.person_id}, scope={narrowed['scope']})\n"
            f"Question: {body.question.strip()}\n\n"
            "Use `view_file` to inspect at most 2 directly relevant files inside `data/` in parallel "
            "(for example `data/budget_and_ledger.json`, `data/governance_rules.json`, "
            "`data/work_items_and_milestones.json`, `data/team_and_approvers.json`, or `data/performance_and_forecasts.json`), "
            "then immediately return ONLY the JSON manifest selecting 2-4 components and listing the exact files you scanned."
        )

    layout_start = time.perf_counter()
    try:
        raw_text = await runtime.run(api_key, prompt, body.mode)
        raw_manifest = _extract_json(raw_text)
    except HTTPException:
        raise
    except Exception as exc:
        raise _classify_error(exc) from exc
    layout_ms = round((time.perf_counter() - layout_start) * 1000)

    hydrated, hydrate_ms = validate_and_hydrate_manifest(raw_manifest, body.person_id)
    files_scanned = hydrated["filesScanned"] or narrowed["filesScanned"]
    if body.mode == "fast":
        files_scanned = narrowed["filesScanned"]

    total_ms = round((time.perf_counter() - total_start) * 1000)
    return {
        "connected": True,
        "mode": body.mode,
        "summary": hydrated["summary"],
        "filesScanned": files_scanned,
        "components": hydrated["components"],
        "timings": {
            "retrieveMs": narrowed["retrieveMs"] if body.mode == "fast" else 0,
            "layoutMs": layout_ms,
            "hydrateMs": hydrate_ms,
            "totalMs": total_ms,
        },
    }


if __name__ == "__main__":
    port = int(os.environ.get("AGENT_PORT", "8090"))
    uvicorn.run("agent_server:app", host="127.0.0.1", port=port, reload=False)
