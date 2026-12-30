# AI Lead Workflow Demo

A local **learning demo** showing GTM campaign lead capture, transparent rule-based scoring, CRM review with human approval before simulated email sending, workflow step tracing, and audit logging.

> **Honest demo notice:** This is a learning prototype, not a production claim. It does **not** contain real customer data, fake business results, or paid LLM calls. Sample records are labelled **Demo data**. Email sending defaults to **simulate** mode, and the AI drafting layer uses a **MockAIProvider (demo mode)**.
>
> *(Note: YOLO computer vision / helmet detection was intentionally separated out of this repo so it can be built cleanly as its own standalone project.)*

---

## Screenshots

- Captured: [`docs/screenshots/01-landing-utm.png`](docs/screenshots/01-landing-utm.png) *(pre-cleanup snapshot from the live local landing page)*
- Remaining placeholders (capture after signing into `/login`):
  - `docs/screenshots/02-crm-dashboard.png` — CRM dashboard KPIs, source/campaign bars, filterable lead table, and drawer
  - `docs/screenshots/03-workflows.png` — Lead workflow visual step flow and expandable run trace
  - `docs/screenshots/04-system-settings.png` — Service health checks and runtime safety modes

---

## Architecture

```text
+-----------------------------------+        +-----------------------------------+
|  Frontend (React + Vite + TS)     |        |  Optional n8n Webhook Receiver    |
|  Landing / Login / CRM / Workflows|        |  (Only used if N8N_WEBHOOK_URL    |
|  System & Settings                |        |   is set; app works standalone)   |
+-----------------+-----------------+        +-----------------^-----------------+
                  | REST / JSON + JWT                          | optional POST
                  v                                            |
+-----------------------------------+                          |
|  Backend API (Node + Express + TS)|--------------------------+
|  Zod validation | bcrypt | JWT    |
|  WorkflowService | MockAIProvider |
|  EmailService (simulate default)  |
+-----------------+-----------------+
                  | Prisma ORM
                  v
+-----------------------------------+
|  PostgreSQL 17                    |
|  7 models: User, Lead, FollowUp-  |
|  Task, EmailDraft, WorkflowRun,   |
|  AuditLog, Note                   |
+-----------------------------------+
```

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide icons
- **Backend:** Node.js 22, Express 5, TypeScript, Zod, bcryptjs, jsonwebtoken
- **Database:** PostgreSQL 17 with Prisma ORM
- **Workflow Logic:** Backend service layer (`backend/src/services/workflow.service.ts`) + optional n8n webhook emitter (`docs/n8n-webhook-example.json`)
- **Testing:** Vitest + Supertest (backend), `tsc --noEmit && vite build` (frontend)
- **Local Deployment & CI:** Docker Compose (`docker-compose.yml`), GitHub Actions (`.github/workflows/ci.yml`)

---

## Features

### GTM & Lead Capture
- Campaign link parsing for `utm_source`, `utm_medium`, `utm_campaign`, `utm_content`, and `utm_term`
- Live **Campaign source summary** card on the landing page with one-click test presets
- Example link: `/?utm_source=linkedin&utm_medium=organic&utm_campaign=ai_workflow_demo`
- Dashboard breakdowns: **Leads by source** and **Leads by campaign**
- Lead detail drawer with full UTM attribution and readable score reasons

### End-to-End GTM Concept (learning overview)
`Audience → Offer → Message → Channel → Landing page → Lead capture → Scoring → Follow up → Sale → Retention → Measurement`
This demo implements the **Landing page → Lead capture → Scoring → Follow up draft (with human approval) → Measurement (by source & campaign)** segment locally.

### Agentic Workflow & CRM
- Deterministic lead scoring (0–100):
  - `+30` company provided
  - `+25` service interest is `AI workflow`, `computer vision`, or `GTM automation`
  - `+20` message length `> 80` characters
  - `+15` phone provided
  - `+10` `utm_source` is `linkedin`
  - Thresholds: `>= 70` → `qualified`, `40–69` → `follow_up`, `< 40` → `new`
- Duplicate check by normalized `email` + `company` (`409 Conflict` + saved `blocked` workflow run)
- Follow-up task auto-created on every valid lead
- `AIProvider` interface with `MockAIProvider` clearly marked `[DEMO MODE]` (no paid key needed)
- Human approval gate required before simulated email send (`EMAIL_MODE=simulate`)
- Status transitions (`new`, `qualified`, `contacted`, `follow_up`, `converted`, `rejected`), notes, and chronological `AuditLog`
- Every workflow execution saved in `WorkflowRun` with timestamped steps and error states

---

## Local Setup (Without Docker)

### 1. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env` and fill in your local PostgreSQL connection string (`DATABASE_URL`), a strong `JWT_SECRET`, and `ADMIN_PASSWORD` (at least 8 characters). Never commit `.env`.

### 2. PostgreSQL + Backend

*(Note: Prisma CLI reads `.env` from `backend/.env` unless exported in your shell first, so export or load root `.env` when calling `prisma db push`.)*

```bash
cd backend
npm install
npx prisma generate
npx prisma db push      # or: npx prisma migrate dev --name init
npm run prisma:seed
npm run dev             # http://localhost:4000
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev             # http://localhost:5173
```

---

## Docker Compose (Local Run)

```bash
cp .env.example .env
# Update POSTGRES_PASSWORD, JWT_SECRET, and ADMIN_PASSWORD inside .env
docker compose up --build
```

Then seed the local database once (in a separate terminal):

```bash
docker compose exec backend npx tsx prisma/seed.ts
```

Open:
- Frontend: `http://localhost:5173`
- Backend API: `http://localhost:4000/api/health`

*(Frontend inside Docker uses nginx to proxy `/api/` to `backend:4000`.)*

---

## Demo Login Method

There are **no** hardcoded passwords in the frontend or backend source. The single admin account is seeded from your `.env` variables via `npm run prisma:seed`:

- Email: value of `ADMIN_EMAIL` (default example in `.env.example`: `admin@demo.local`)
- Password: value of `ADMIN_PASSWORD` (hashed with bcrypt before storing in PostgreSQL)

Visit `http://localhost:5173/login` and sign in with those local values.

---

## Environment Variables

| Variable | Required | Default / Example | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | Yes | `postgresql://postgres:CHANGE_ME...@localhost:5432/ai_lead_safety_demo?schema=public` | PostgreSQL connection string for Prisma |
| `BACKEND_PORT` | No | `4000` | Express server port |
| `CORS_ORIGIN` | No | `http://localhost:5173` | Comma-separated allowed frontend origins |
| `JWT_SECRET` | Yes | (change locally, 16+ chars) | Secret used to sign admin JWT tokens |
| `JWT_EXPIRES_IN` | No | `8h` | JWT expiry duration |
| `ADMIN_NAME` | Seed | `Demo Admin` | Name for seeded admin user |
| `ADMIN_EMAIL` | Seed | `admin@demo.local` | Email for seeded admin user |
| `ADMIN_PASSWORD` | Seed | (required for seed, 8+ chars) | Plain password hashed with bcrypt at seed time |
| `DEMO_MODE` | No | `true` | Displays demo-mode indicators across API/UI |
| `EMAIL_MODE` | No | `simulate` | `simulate` (default) or `disabled`; never sends real email |
| `AI_PROVIDER` | No | `mock` | `mock` default; optional interface ready for future adapter |
| `AI_API_KEY` | No | empty | Unused placeholder (no paid API required) |
| `N8N_WEBHOOK_URL` | No | empty | Optional webhook target; leave empty to run standalone |
| `VITE_API_BASE_URL` | No | `http://localhost:4000` | Frontend API base (empty string when proxied via nginx) |

---

## Backend API List

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Backend and PostgreSQL health + mode flags |
| `POST` | `/api/auth/login` | Public | Admin login returning JWT |
| `GET` | `/api/auth/me` | JWT | Current authenticated admin profile |
| `POST` | `/api/leads` | Public | Submit landing page lead, run scoring/task/draft workflow |
| `GET` | `/api/leads` | JWT | List leads (`status`, `source`, `campaign`, `search`, `minScore`, `maxScore`) |
| `GET` | `/api/leads/:id` | JWT | Lead detail with tasks, drafts, notes, runs, and audit logs |
| `PATCH` | `/api/leads/:id/status` | JWT | Update lead status and record audit log |
| `POST` | `/api/leads/:id/notes` | JWT | Add internal note to lead |
| `POST` | `/api/leads/:id/email-draft/approve` | JWT | Approve email draft and run simulated send |
| `POST` | `/api/leads/:id/email-draft/reject` | JWT | Reject email draft and log decision |
| `GET` | `/api/dashboard/summary` | JWT | Totals, leads by source, campaign, and status |
| `GET` | `/api/workflow-runs` | JWT | Recent workflow runs with step traces |

---

## Optional n8n Integration

The backend service layer handles all core automation without an n8n account. If you want to connect n8n later, create a Webhook trigger node, paste its URL into `N8N_WEBHOOK_URL`, and inspect [`docs/n8n-webhook-example.json`](docs/n8n-webhook-example.json) for the emitted `lead.captured` payload shape.

---

## VPS Deployment Idea (Documentation Only — Not Deployed)

1. Provision a Linux VPS and SSH in as a non-root user with key authentication.
2. Install Docker + Docker Compose plugin and configure a firewall (`22`, `80`, `443`).
3. Clone the repo with Git, create `.env` on the server with strong secrets (`ADMIN_PASSWORD`, `JWT_SECRET`, `POSTGRES_PASSWORD`), and keep `.env` outside Git.
4. Run `docker compose up -d --build` and run the Prisma schema push / seed once.
5. Put a reverse proxy (Caddy or Nginx with Let's Encrypt TLS) in front of the frontend and backend containers, keeping PostgreSQL port `5432` internal to Docker networking only.

---

## Security Notes

- Passwords hashed with `bcryptjs`; JWT protects all admin endpoints.
- Inputs validated with Zod.
- `.env` and `.pgdata-demo/` are excluded via `.gitignore`.
- Email sending defaults to `simulate` (no SMTP/external API credentials).
- Audit logs record login, lead creation, duplicates, validation failures, status changes, notes, and draft approvals/rejections.

---

## Limitations

- **Mock email:** Simulated send only; nothing is delivered externally.
- **Mock AI provider:** Drafts are deterministic templates labelled `[DEMO MODE]`.
- **Single admin role:** No RBAC, refresh tokens, or rate limiting configured yet.
- **Not production ready.**

---

## Future Improvements

- Real LLM provider adapter behind `AIProvider` (with cost controls and user consent)
- Optional n8n workflows connected via `N8N_WEBHOOK_URL`
- Real transactional email provider (disabled until explicitly approved)
- Role-based access control (`admin`, `reviewer`, `viewer`) and rate limiting
- VPS deployment with HTTPS reverse proxy, structured logging, and monitoring
