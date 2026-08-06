# Business Workflow OS — Project Structure Report

A comprehensive structural report of the repository: page & route mapping, file
tree & component hierarchy, architecture & integrations, and summary docs.

- **Repo root:** `business-workflow-os/`
- **Backend:** FastAPI + CrewAI agent chain (`backend/`)
- **Frontend:** Next.js 14 (App Router) dashboard (`frontend/`)
- **Tests:** pytest contract + integration suites (`tests/`)

---

## 1. Page & Route Mapping

### 1.1 Frontend routes (Next.js App Router, `frontend/app/`)

| Route | File | Purpose |
|---|---|---|
| `/` | `app/page.jsx` | Dashboard — KPIs, agent status, activity feed, quick actions |
| `/trigger` | `app/trigger/page.jsx` | Trigger a workflow (form driven by `lib/workflows.js`) |
| `/approvals` | `app/approvals/page.jsx` | Human-approval queue; approve / reject pending items |
| `/conversations` | `app/conversations/page.jsx` | Cross-run conversation / activity log |
| `/memory` | `app/memory/page.jsx` | Long-term memory records (learnings from past runs) |
| `/integrations` | `app/integrations/page.jsx` | Connector integration status (WhatsApp, Gmail, Sheets, Docs) |
| `/history` | `app/history/page.jsx` | Recent workflow runs, newest first |
| `/settings` | `app/settings/page.jsx` | Platform settings / configuration surface |
| `/status/[id]` | `app/status/[id]/page.jsx` | Live status of a single run (dynamic param `id`) |
| `/report/[id]` | `app/report/[id]/page.jsx` | Final report of a completed run (dynamic param `id`) |

Shared shell: `app/layout.jsx` (root layout, fonts, wraps children in
`AppShell`). Global styles: `app/globals.css` (dark-premium design tokens +
reusable component classes).

### 1.2 Backend API endpoints (FastAPI, `backend/api/main.py`)

| Method | Path | Handler | Notes |
|---|---|---|---|
| GET | `/health` | `health` | Liveness probe incl. Supabase mirror status |
| POST | `/workflow/trigger` | `trigger` | Start a workflow; returns `{workflow_id, status, current_agent, provider}`; 422 for unknown workflow_type |
| GET | `/workflow/status/{workflow_id}` | `status` | Live run state; 404 if unknown |
| GET | `/workflow/report/{workflow_id}` | `report` | Final report JSON; 404 if none yet |
| GET | `/workflows` | `list_workflows` | All known runs (rich records incl. `step_outputs`) |
| GET | `/workflows/history?limit=` | `history` | Recent runs, newest first (default 20) |
| GET | `/approvals?status=pending\|approved\|rejected` | `approvals` | Approval queue; 422 on bad status |
| POST | `/approvals/{approval_id}/resolve` | `resolve_approval` | Body `{decision: approved\|rejected, resolved_by}`; 404 unknown, 409 already resolved |

CORS: allowed origins from `ALLOWED_ORIGINS` (default `http://localhost:3000,http://127.0.0.1:3000`).

---

## 2. File Tree & Component Hierarchy

### 2.1 Repository root

```
business-workflow-os/
├── README.md                  # setup, persistence, deployment guide
├── LICENSE
├── .gitignore
├── Procfile                   # Render start command
├── render.yaml                # Render Blueprint (backend service)
├── PROJECT_STRUCTURE.md       # this report
├── backend/                   # FastAPI + agent orchestration
├── frontend/                  # Next.js dashboard
├── tests/                     # pytest suites
└── docs/                      # product / agent / demo docs
```

### 2.2 Backend (`backend/`)

```
backend/
├── api/
│   ├── main.py                # FastAPI app + all routes (see §1.2)
│   ├── models.py              # Pydantic request/response schemas
│   └── background_runner.py   # background 6-phase orchestrator, retry, approval gate
├── agents/
│   ├── agents.py              # make_agents(); AGENT_ORDER = 6-agent chain
│   ├── tasks.py               # build_tasks(); per-agent task definitions
│   ├── crew.py                # execute_task / update_llm_context helpers
│   └── tools.py               # connector tools (process_refund, onboard_vendor, …)
├── config/
│   ├── litellm_config.py      # provider resolution (NIM / Gemini / MockLLM)
│   └── mock_llm.py            # deterministic offline MockLLM (CrewAI BaseLLM)
├── data/
│   ├── workflow_registry.json # canonical workflow defs (refund, vendor_onboarding, expense_approval)
│   └── db_state.json          # file-backed store data (generated)
├── db/
│   ├── queries.py             # authoritative file-backed persistence (JSON + lock)
│   ├── supabase_client.py     # tiny Supabase REST client (no SDK dep)
│   └── supabase_mirror.py     # best-effort write-through mirror to Supabase
├── integrations/
│   ├── _env.py                # tolerant .env loader + getenv
│   ├── email.py               # Gmail via smtplib
│   ├── whatsapp.py            # Twilio WhatsApp + webhook parser
│   ├── google_docs.py         # Google Docs via service account
│   └── google_sheets.py       # Google Sheets via gspread
├── memory/
│   ├── memory_store.py        # Long/Short memory vocabulary over store
│   └── vector_store.py        # vector index placeholder (not_implemented)
├── persistence/
│   ├── store.py               # persistence seam; delegates to db/queries.py
│   └── data.json              # fallback store data (generated)
├── tools/
│   └── app_tools.py           # optional external-integration CrewAI tools
├── workflow_engine/
│   └── engine.py              # DAG / step runner (WorkflowEngine, WorkflowStep)
├── utils.py                   # extract_json / safe_dict helpers
├── requirements.txt           # runtime dependencies
├── .env.example               # documented config keys
└── .env                       # gitignored local config (AI_PROVIDER=mock)
```

### 2.3 Frontend (`frontend/`)

```
frontend/
├── package.json               # next 14.2.5, react 18.3.1, tailwind 3.4.13, lucide-react, recharts
├── tailwind.config.js         # dark design tokens + boxShadow tokens (card, selected, glow)
├── postcss.config.js
├── app/
│   ├── layout.jsx             # root layout, wraps in AppShell
│   ├── globals.css            # design tokens + .page-title/.card/.btn-primary/.icon-tile …
│   ├── page.jsx               # → Dashboard
│   ├── trigger/page.jsx       # → Trigger Workflow
│   ├── approvals/page.jsx     # → Approvals
│   ├── conversations/page.jsx # → Conversations
│   ├── memory/page.jsx        # → Memory
│   ├── integrations/page.jsx  # → Integrations
│   ├── history/page.jsx       # → History
│   ├── settings/page.jsx      # → Settings
│   ├── status/[id]/page.jsx   # → Live Status
│   └── report/[id]/page.jsx   # → Final Report
└── components/
    ├── AppShell.jsx           # layout shell (sidebar + top bar)
    ├── Nav.jsx                # sidebar navigation
    ├── Dashboard.jsx          # home page content
    ├── WorkflowForm.jsx       # trigger form (dynamic fields per workflow type)
    ├── CommandCenter.jsx      # quick actions / command surface
    ├── AgentStatusPanel.jsx   # 6-agent pipeline status + run counter
    ├── StepTracker.jsx        # vertical step tracker (done/active/pending)
    ├── ReportView.jsx         # final report rendering
    ├── TokenUsage.jsx         # token budget pill + glowing progress bar
    ├── TokenChart.jsx         # recharts token-series chart
    ├── StatTile.jsx           # KPI tile
    ├── ActivityFeed.jsx       # recent activity list
    ├── StatusBadge.jsx        # status → colored pill
    ├── AgentIcon.jsx          # per-agent lucide icon
    ├── IntegrationIcon.jsx    # per-integration icon
    ├── JsonBlock.jsx          # pretty-printed JSON block
    ├── EmptyState.jsx         # empty list placeholder
    └── Skeleton.jsx           # loading skeleton
└── lib/
    ├── api.js                 # centralized API client (all backend calls)
    ├── workflows.js           # WORKFLOW_DEFS (mirrors backend registry) + helpers
    ├── agents.js              # AGENT_STEPS / AGENT_ORDER (pipeline order)
    ├── ui.js                  # STATUS_BADGE map, statusLabel, workflowLabel
    ├── format.js              # timeAgo, formatDateTime, formatMoney, duration
    └── mock.js                # demo fallbacks: token estimates, integrations, activity
```

### 2.4 Tests (`tests/`)

```
tests/
├── test_agents_chain.py       # agent pipeline end-to-end assertions
├── test_api_contract.py       # API contract + response shapes
└── test_integration.py        # connector / integration behavior
```

### 2.5 Docs (`docs/`)

```
docs/
├── agent_roster.md            # the 6 agents, roles, tools
├── api_contract.md            # API contract stub
├── architecture_diagram.png   # architecture visual
├── demo_script.md             # demo walkthrough
└── reused_vs_new_summary.md   # reuse / new-code summary
```

---

## 3. Architecture & Integrations

### 3.1 Request flow

```
Frontend (lib/api.js)
   │  POST /workflow/trigger  {workflow_type, fields, request}
   ▼
api/main.py → background_runner.trigger_workflow
   │  validates against data/workflow_registry.json
   │  persists record (db/queries.py) + starts daemon thread
   ▼
_run_workflow_phases:  Intake → Planning → Decision → Execution → Validation → Reporting
   │  each phase: update_llm_context → execute_task → store.log_agent_output
   │  Execution phase: ONE automatic retry on connector failure
   │  Decision phase:   pauses at pending_approval when needs_approval
   ▼
Frontend polls  GET /workflow/status/{id}   → step tracker
Frontend reads  GET /workflow/report/{id}   → final report
```

### 3.2 Agent chain

Pipeline order (`AGENT_ORDER` in `backend/agents/agents.py`, mirrored in
`frontend/lib/agents.js`):

| Phase | Role | Notes |
|---|---|---|
| Intake | Classify & extract | produces request id + classification |
| Planning | Design the plan | calls `query_long_memory` |
| Decision | Rules & rationale | may call `create_approval` → pauses run |
| Execution | Run connectors | `process_refund` / `onboard_vendor` / `approve_expense`, 1 retry |
| Validation | Verify results | checks against registry `validation_criteria` |
| Reporting | Audit & summary | calls `save_run_report` → persists report + long-memory learnings |

LLM resolution (`backend/config/litellm_config.py`): `NIM_API_KEY` → NVIDIA NIM,
else `GEMINI_API_KEY` → Gemini, else offline `MockLLM` (`AI_PROVIDER=mock` forces
mock). The MockLLM emits real native tool calls so CrewAI genuinely executes the
connector tools.

### 3.3 Connector tools (`agents/tools.py` + `tools/app_tools.py`)

- **Core connectors** (`agents/tools.py`): `process_refund`, `onboard_vendor`,
  `approve_expense`, `create_approval`, `query_long_memory`, `save_run_report`.
  `CONNECTOR_FAIL_CHANCE` (default 0.15) plus `force_fail` enable the retry path.
- **External integrations** (`tools/app_tools.py`, lazy imports): `send_whatsapp_msg`,
  `send_email`, `append_to_sheet`, `create_google_doc`.
- **Supporting modules** (`integrations/`): `email.py` (Gmail SMTP), `whatsapp.py`
  (Twilio), `google_sheets.py` (gspread), `google_docs.py` (Docs API). All return
  `{"ok": bool, ...}` and never crash the chain.

### 3.4 Persistence & memory

- `db/queries.py` is the **authoritative** file-backed store (JSON under a
  per-process lock). `persistence/store.py` delegates to it when importable.
- `db/supabase_mirror.py` writes through to Supabase tables on a background worker
  (`workflow_runs`, `reports`, `agent_output_history`, `approvals`; `long_memory`
  skipped if missing). Never blocks or breaks the file path.
- Long memory: run summaries/learnings used by Planning. Short memory: live run
  record / resume point for approval gates.

### 3.5 Frontend ↔ backend wiring

- All calls go through `frontend/lib/api.js`; base URL
  `http://127.0.0.1:8177`, overridable via `NEXT_PUBLIC_API_BASE_URL`.
- Workflow types: `frontend/lib/workflows.js` mirrors
  `backend/data/workflow_registry.json` (refund auto-approve $100, expense $500,
  vendor onboarding no limit).
- Status/approval labels: `frontend/lib/ui.js`.

### 3.6 Configuration (`backend/.env.example` / root `.env`)

| Variable | Purpose |
|---|---|
| `AI_PROVIDER=mock` | Force offline MockLLM (local only) |
| `NIM_API_KEY` / `GEMINI_API_KEY` | Real LLM providers |
| `CONNECTOR_FAIL_CHANCE` | Transient connector failure rate (0 for clean demo) |
| `SUPABASE_URL` / `SUPABASE_KEY` | Optional Supabase mirror |
| `TWILIO_*`, `SMTP_*` | WhatsApp / email integrations |
| `GOOGLE_SHEETS_CREDENTIALS_PATH` / `GOOGLE_CREDENTIALS_JSON` | Google service account |
| `ALLOWED_ORIGINS` | Backend CORS allow-list |
| `NEXT_PUBLIC_API_BASE_URL` | Frontend → backend base URL |

---

## 4. Summary

- **Frontend:** 10 routes, 18 shared components, 6 lib modules; premium dark
  theme (canvas `#09090b`, accent blue `#3b82f6`) with reusable
  `page-title` / `card` / `btn-primary` / `icon-tile` classes and
  `card` / `selected` / `glow` shadow tokens.
- **Backend:** FastAPI (8 endpoints), 6-agent CrewAI chain with background
  orchestration, automatic Execution retry, human-approval pause/resume, and a
  swap-in file→Supabase persistence seam.
- **Verification:** all 10 pages return 200; live runs complete with all 6
  `step_outputs`; tests live in `tests/` (`test_agents_chain.py`,
  `test_api_contract.py`, `test_integration.py`).
- **Known backend issue (out of scope):** Vendor Onboarding Execution step can
  fail — `onboard_vendor` receives `details` as a string while the tool schema
  expects a dict; run then completes with a failed execution and no
  `final_reference_id`.
