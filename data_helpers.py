"""Deterministic role-scoped data narrowing and pass-through hydration for Catalyst Summit 2027.

This ~150-line module is the production seam you would swap for BigQuery, Snowflake,
Postgres, or vector search in an enterprise deployment. Everything downstream
(Antigravity layout selection, validation, and React components) stays identical.
"""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

ROOT_DIR = Path(__file__).resolve().parent
DATA_DIR = ROOT_DIR / "data"

REGISTERED_COMPONENTS = {
    "StatusAttention",
    "PerformanceMonitor",
    "AllocationExplorer",
    "ScenarioBuilder",
    "OutcomeForecaster",
    "PackageConfigurator",
    "SchedulePlanner",
    "GovernancePathway",
    "WorkflowTracker",
    "ResourceExplorer",
    "DocumentWorkspace",
    "PeopleFinder",
    "ActionComposer",
}

ROLE_ASSET_IDS: dict[str, list[str]] = {
    "vp_sponsor": ["*"],
    "andre": ["file_sched_v3", "file_sched_old", "file_qa_report"],
    "samira": ["file_brand_kit", "file_campaign_report"],
    "tessa": ["file_speaker_kit", "file_travel_policy"],
    "chloe": ["file_sponsor_sheet"],
}


def _read_json(filename: str) -> Any:
    return json.loads((DATA_DIR / filename).read_text(encoding="utf-8"))


def _read_text(relative_path: str, max_chars: int = 1600) -> str:
    path = DATA_DIR / relative_path
    if not path.exists():
        return ""
    text = path.read_text(encoding="utf-8").strip()
    return text[:max_chars] + ("…" if len(text) > max_chars else "")


def _is_exec(person_id: str) -> bool:
    return person_id == "vp_sponsor"


def _allowed_categories(person_id: str, team: list[dict[str, Any]]) -> set[str]:
    if _is_exec(person_id):
        return set()
    for p in team:
        if p.get("id") == person_id:
            return set(p.get("category_ids", []))
    return set()


def _authorized_assets(person_id: str, assets: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if _is_exec(person_id):
        return assets
    allowed = set(ROLE_ASSET_IDS.get(person_id, []))
    return [a for a in assets if a.get("id") in allowed]


def get_role_context(person_id: str, question: str) -> dict[str, Any]:
    """Deterministically narrow authorized /data records for (person_id, question) in <5ms."""
    started = time.perf_counter()
    q = question.lower()

    context_json = _read_json("workshop_context.json")
    team = _read_json("team_and_approvers.json")
    budget = _read_json("budget_and_ledger.json")
    perf = _read_json("performance_and_forecasts.json")
    work = _read_json("work_items_and_milestones.json")
    governance = _read_json("governance_rules.json")
    packages = _read_json("packages_and_inventory.json")
    assets = _read_json("assets_and_docs.json")
    slack = _read_json("slack_threads.json")

    profile = next((p for p in context_json["profiles"] if p["person_id"] == person_id), None)
    if not profile:
        raise ValueError(f"Unknown person_id: {person_id}")

    is_exec = _is_exec(person_id)
    allowed_cats = _allowed_categories(person_id, team)
    files_scanned: list[str] = ["data/workshop_context.json", "data/team_and_approvers.json"]

    # Always include compact directory index so PeopleFinder and approver lookups stay exact
    directory_summary = [
        {
            "id": p["id"],
            "name": p["name"],
            "role": p["role"],
            "authority": p["authority"],
            "owns": p["owns"],
            "email": p.get("email"),
            "handle": p.get("handle"),
            "channel": p.get("channel"),
        }
        for p in team
    ]

    packet: dict[str, Any] = {
        "event": {
            "name": context_json["event"]["name"],
            "as_of": context_json["event"]["as_of"],
            "start": context_json["event"]["start"],
            "end": context_json["event"]["end"],
        },
        "active_user": {
            "person_id": profile["person_id"],
            "display_name": profile["display_name"],
            "title": profile["title"],
            "scope": profile["scope"],
            "today": profile["today"],
            "goal": profile["goal"],
        },
        "directory": directory_summary,
    }

    # Budget & pending requests (role-scoped)
    if is_exec or any(k in q for k in ("budget", "spend", "afford", "fund", "invest", "money", "cost", "approve", "decision", "status", "attention", "travel", "flight", "ad", "campaign", "contractor", "livestream", "reserve", "headroom", "signage")):
        files_scanned.append("data/budget_and_ledger.json")
        cats = budget["categories"] if is_exec else [c for c in budget["categories"] if c["id"] in allowed_cats]
        reqs = budget["pending_requests"] if is_exec else [r for r in budget["pending_requests"] if r["category_id"] in allowed_cats or r.get("requested_by") == person_id]
        packet["budget"] = {
            "summary": budget["summary"] if is_exec else None,
            "categories": cats,
            "pending_requests": reqs,
        }

    # Governance rules
    if any(k in q for k in ("approv", "policy", "rule", "tier", "waiver", "exception", "travel", "flight", "decision", "memo", "counteroffer", "sponsor", "vip", "pass", "stage", "afford", "who", "contact", "reach", "escalat")):
        files_scanned.append("data/governance_rules.json")
        packet["governance_rules"] = governance

    # Performance & registration forecasts
    if is_exec or person_id in ("samira", "chloe", "andre") or any(k in q for k in ("track", "goal", "regist", "sponsor", "readiness", "pace", "forecast", "advertis", "cpa", "campaign", "status", "attention", "metric", "doing")):
        files_scanned.append("data/performance_and_forecasts.json")
        packet["performance"] = {
            "as_of": perf["as_of"],
            "metrics": perf["metrics"],
            "assumptions": perf["assumptions"],
            "readiness": perf.get("readiness"),
        }

    # Work items & milestones (role-scoped)
    if is_exec or person_id in ("andre", "tessa") or any(k in q for k in ("bug", "block", "launch", "deadline", "schedule", "contractor", "qa", "speaker", "bio", "headshot", "deliverable", "task", "work", "milestone", "status", "attention", "missing", "delay")):
        files_scanned.append("data/work_items_and_milestones.json")
        items = [
            item
            for item in work["work_items"]
            if is_exec
            or item.get("owner_id") == person_id
            or item.get("category_id") in allowed_cats
            or person_id in item.get("visible_to", [])
        ]
        packet["work_items"] = items
        packet["milestones"] = work["milestones"]

    # Sponsorship packages & inventory
    if is_exec or person_id == "chloe" or any(k in q for k in ("sponsor", "gold", "package", "concession", "counteroffer", "vip", "pass", "push", "benefit", "entitlement", "stage")):
        files_scanned.append("data/packages_and_inventory.json")
        packet["packages"] = packages

    # Authorized files & matching markdown excerpts
    auth_assets = _authorized_assets(person_id, assets)
    if any(k in q for k in ("file", "doc", "report", "policy", "agreement", "reimburse", "brand", "kit", "asset", "schedule", "feed", "qa", "campaign", "guide", "learn", "benefit", "template", "memo", "travel", "require")):
        files_scanned.append("data/assets_and_docs.json")
        packet["authorized_files"] = [
            {
                "id": a["id"],
                "title": a["title"],
                "type": a["type"],
                "status": a["status"],
                "note": a.get("note", ""),
                "has_local_excerpt": bool(a.get("content_path")),
            }
            for a in auth_assets
        ]
        excerpts: dict[str, str] = {}
        for a in auth_assets:
            cp = a.get("content_path")
            if not cp:
                continue
            title_low = f"{a['title']} {a.get('note', '')} {' '.join(a.get('tags', []))}".lower()
            words = [w for w in q.replace("?", "").replace(",", "").split() if len(w) > 3]
            if any(w in title_low for w in words) or len(auth_assets) <= 2:
                files_scanned.append(f"data/{cp}")
                excerpts[a["id"]] = _read_text(cp, max_chars=900)
        if excerpts:
            packet["document_excerpts"] = excerpts

    # Relevant Slack context (compact)
    relevant_slack = [
        t for t in slack
        if is_exec or person_id in str(t).lower() or any(c.replace("cat_", "") in str(t).lower() for c in allowed_cats)
    ][:3]
    if relevant_slack and any(k in q for k in ("attention", "status", "delay", "decision", "slack", "update", "sponsor", "travel", "contractor", "speaker")):
        files_scanned.append("data/slack_threads.json")
        packet["slack_highlights"] = relevant_slack

    retrieve_ms = round((time.perf_counter() - started) * 1000)
    return {
        "role": profile,
        "scope": profile["scope"],
        "filesScanned": list(dict.fromkeys(files_scanned)),
        "context": packet,
        "retrieveMs": retrieve_ms,
    }


def validate_and_hydrate_manifest(raw_manifest: dict[str, Any], person_id: str) -> tuple[dict[str, Any], int]:
    """Validate component types & record IDs against /data fresh, passing custom props through untouched."""
    started = time.perf_counter()
    team = _read_json("team_and_approvers.json")
    budget = _read_json("budget_and_ledger.json")
    work = _read_json("work_items_and_milestones.json")
    assets = _authorized_assets(person_id, _read_json("assets_and_docs.json"))

    valid_ids = {
        *(p["id"] for p in team),
        *(c["id"] for c in budget["categories"]),
        *(r["id"] for r in budget["pending_requests"]),
        *(w["id"] for w in work["work_items"]),
        *(a["id"] for a in assets),
    }
    team_ids = {p["id"] for p in team}
    asset_ids = {a["id"] for a in assets}

    raw_components = raw_manifest.get("components")
    if not isinstance(raw_components, list):
        raw_components = []

    seen_types: set[str] = set()
    clean_components: list[dict[str, Any]] = []

    for comp in raw_components:
        if not isinstance(comp, dict):
            continue
        comp_type = comp.get("type")
        if comp_type not in REGISTERED_COMPONENTS or comp_type in seen_types:
            continue
        seen_types.add(comp_type)

        raw_ids = comp.get("recordIds") if isinstance(comp.get("recordIds"), list) else []
        filtered_ids = [str(rid) for rid in raw_ids if str(rid) in valid_ids]

        props = dict(comp.get("props") or {})
        if comp_type == "PeopleFinder" and filtered_ids:
            matched_people = [rid for rid in filtered_ids if rid in team_ids]
            if matched_people:
                props.setdefault("recordIds", matched_people)
        elif comp_type == "DocumentWorkspace" and filtered_ids:
            matched_files = [rid for rid in filtered_ids if rid in asset_ids]
            if matched_files:
                props.setdefault("initialFileIds", matched_files)

        clean_components.append(
            {
                "type": comp_type,
                "title": str(comp.get("title") or comp_type),
                "scope": "all" if _is_exec(person_id) else "assigned",
                "recordIds": filtered_ids,
                "props": props,
            }
        )
        if len(clean_components) >= 4:
            break

    if not clean_components:
        clean_components = [
            {
                "type": "StatusAttention",
                "title": "Status & Attention",
                "scope": "all" if _is_exec(person_id) else "assigned",
                "recordIds": [],
                "props": {},
            }
        ]

    hydrate_ms = round((time.perf_counter() - started) * 1000)
    return (
        {
            "summary": str(raw_manifest.get("summary") or "").strip(),
            "filesScanned": [str(f) for f in (raw_manifest.get("filesScanned") or []) if isinstance(f, str)],
            "components": clean_components,
        },
        hydrate_ms,
    )
