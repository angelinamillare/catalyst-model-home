# Catalyst Summit 2027 — Model Home (Complete)

A complete, optimized Generative UI application for the fictional May 2027 Catalyst Summit scenario, powered by the **Google Antigravity Python SDK** and **13 reusable interactive React components**.

## Quick Start on Replit

1. Import this repository into Replit.
2. Open **Secrets** and add `GEMINI_API_KEY` (get a key at `https://aistudio.google.com/app/api-keys`).
3. Click **Run** — the Express API automatically bootstraps the Python `google-antigravity` service on first boot.
4. Pick any of the 5 employee roles on the Overview page and ask a question (compare **Quickcast** vs. **Deep-Dive** modes).

## What's Inside

- `data/` — Local company ledger, governance rules, team directory, milestones, packages, Slack threads, and 10 documents (no database required).
- `data_helpers.py` — `<5ms` deterministic role-scoped narrowing + server-side manifest validation.
- `agent_server.py` — Warm Google Antigravity SDK backend (`ThinkingLevel.LOW`, fail-fast `429` handling, Quickcast + Deep-Dive modes).
- `artifacts/catalyst-summit/` — React frontend with Overview, 13-component Library (including `PeopleFinder`), and live role workspaces.
- `artifacts/api-server/` — Lightweight Express proxy managing `/api/workspace/assemble`.
