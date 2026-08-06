# Business Workflow OS

Workflow orchestration scaffold with a FastAPI backend and a Next.js frontend.

## Layout

- `backend/` FastAPI app, agent orchestration, memory, and workflow engine
- `frontend/` Next.js dashboard, workflow trigger, live status, and report views
- `tests/` backend contract and integration tests
- `docs/` product, agent, and demo documentation

## Configuration

Environment is loaded tolerantly from `backend/.env` then the repository-root
`.env` (real shell env vars always win). A malformed line never crashes startup.

- `AI_PROVIDER=mock` in `backend/.env` forces the deterministic offline
  `MockLLM` so the 6-agent chain and demo never depend on an API. Remove it (or
  unset it) to use `GEMINI_API_KEY` / `NIM_API_KEY` from the root `.env`.
- `CONNECTOR_FAIL_CHANCE` (default `0.15`) is the transient connector failure
  rate; set to `0` in `backend/.env` for a clean demo (retries are still
  testable deterministically via `simulate_failure`).
- Supabase (optional mirror): set `SUPABASE_URL` and `SUPABASE_KEY` in the root
  `.env` (see `backend/.env.example` for the config keys). The mirror is
  write-through and best-effort; it never blocks or breaks the file-backed
  store.

## Persistence

`backend/db/queries.py` is the authoritative JSON file store (atomic under a
per-process lock, so concurrent status polls can never drop writes). When
`SUPABASE_URL`/`SUPABASE_KEY` are present, `backend/db/supabase_mirror.py`
replicates every write into the user's Supabase tables on a background worker:

- `workflow_runs` — id (uuid5 derived from the file id), workflow_type, status,
  current_agent, timestamps. Supabase only allows `running/completed/failed`
  for `status`; in-flight file states (`paused`, `pending_approval`) are folded
  to `running` there.
- `reports` — one row per final report (`full_report` jsonb).
- `agent_output_history` — one row per agent step.
- `approvals` — one row per human approval.
- `long_memory` — skipped if the table doesn't exist (counted, never fails).

Mirror failures are counted and surfaced via `supabase_mirror.status()`; no
keys or secrets are ever logged. The Supabase layer is the swap-in target for
moving the whole store to Supabase without touching the agents or API layer.
