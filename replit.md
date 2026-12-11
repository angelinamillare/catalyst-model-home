# Catalyst Summit 2027 — Model Home (Complete)

The fully built, optimized Generative UI reference application for the Catalyst Summit 2027 workshop, powered by the Google Antigravity Python SDK.

## Run & Operate

- Add `GEMINI_API_KEY` in Replit **Secrets** (get a key at `https://aistudio.google.com/app/api-keys`).
- Package manager: `pnpm@10` (`CI=true pnpm install --frozen-lockfile`).
- Click **Run** — the web frontend (`artifacts/catalyst-summit`) and Express API (`artifacts/api-server`) start together, and the Express server automatically bootstraps and manages `agent_server.py` (port `8090`).
- `pnpm run typecheck` — full TypeScript check across all packages.
- `pnpm run build` — full typecheck + production build.

## Architecture (4-Stage Production GenUI)

1. **Local Data (`data/`):** 14 structured JSON/MD/CSV files + 10 reference documents (`data/documents/`). No database or `DATABASE_URL` is used. Existing database scaffolding is intentionally unused—do not configure, activate, or remove it.
2. **Deterministic Narrowing (`data_helpers.py`):** Narrows authorized records for `(person_id, scope, question)` in `<5ms` before calling the model.
3. **Antigravity Layout & Doc-Chat Brain (`agent_server.py`):** Uses `google-antigravity` (`model="gemini-3.5-flash-lite"` default with optional `GEMINI_MODEL` override, `ThinkingLevel.LOW`, single-task pre-warmed zero-history `StandbyAgentWorker`, `policies=[policy.deny_all(), policy.allow("finish")]`) to select 2–4 registered components in ~1–3s and power grounded `/doc-chat` Q&A.
4. **Validation & UI Assembly:** `validate_and_hydrate_manifest()` validates IDs/components server-side, and `artifacts/catalyst-summit/src/pages/simulation.tsx` mounts interactive React components dynamically from `GENUI_REGISTRY` (all 13 components, including `PeopleFinder`) with Smart Auto-Fill layout and shared-state daisy-chaining.

## Key Files

- `agent_server.py` — Google Antigravity FastAPI service (`/health`, `/assemble`, `/doc-chat`)
- `data_helpers.py` — `<5ms` role-scoped retrieval + pass-through manifest validation
- `artifacts/api-server/src/routes/workspace.ts` — Express proxy + automatic Python `.venv` bootstrapper
- `artifacts/catalyst-summit/src/components/genui/registry.ts` — 13-component `GENUI_REGISTRY`
- `artifacts/catalyst-summit/src/components/genui/PeopleFinder.tsx` — Directory & approval-authority component
- `artifacts/catalyst-summit/src/pages/simulation.tsx` — Live role workspace canvas with Smart Auto-Fill layout & timing telemetry
