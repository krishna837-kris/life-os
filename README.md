# LifeOS v1.0

A local-first personal operating system built with **FastAPI**, **SQLAlchemy 2.0**, **Alembic**, **PostgreSQL 16**, and **React 19 + Vite + Tailwind CSS v4**.

## Modules

| Module | Route | API Prefix | Highlights |
| :--- | :--- | :--- | :--- |
| **Dashboard** | `/` | `/api/v1/dashboard` | Daily check-in, focus metrics, upcoming tasks, habits, goals, journal, health, and reviews overview |
| **Quick Inbox** | `/inbox` | `/api/v1/inbox` | Fast capture of tasks/ideas/notes, pin/archive, and one-click promotion to Tasks |
| **Tasks & Projects** | `/tasks` | `/api/v1/tasks`, `/api/v1/projects` | Status workflow (`todo`, `in_progress`, `done`), priorities, due filters, project & goal linking |
| **Habits & Routines** | `/habits` | `/api/v1/habits` | Daily/weekly cadences, streak calculation, **14d / 30d interactive consistency heatmap** |
| **Goals & Milestones** | `/goals` | `/api/v1/goals` | Time-bound goals, milestones, progress tracking, linked tasks & habits |
| **Journal & Notes** | `/journal` | `/api/v1/journal` | Markdown preview, templates, tags, search, pin/archive, Daily Check-in carry-over |
| **Health & Fitness** | `/health` | `/api/v1/health-fitness` | Workout logger, daily sleep/steps/hydration/weight/resting HR/energy logs, 7d/30d summary |
| **Reviews** | `/reviews` | `/api/v1/reviews` | Weekly & monthly retrospectives with live cross-module metric roll-ups and saved snapshots |
| **Settings & System** | `/settings`, `/system` | `/api/v1/settings`, `/health`, `/health/db` | Workspace preferences, theme toggle (light/dark), live API & PostgreSQL health checks |

## Project Structure

```text
LIFE OS/
├── docker-compose.yml       # PostgreSQL 16 local database
├── backend/
│   ├── alembic/             # Schema migrations (0001 -> 0006)
│   ├── app/
│   │   ├── api/v1/          # FastAPI routers
│   │   ├── core/            # Settings & configuration
│   │   ├── db/              # SQLAlchemy Base & session management
│   │   ├── models/          # ORM models (13 tables)
│   │   ├── schemas/         # Pydantic v2 schemas
│   │   └── services/        # Business logic & aggregations
│   └── tests/               # Unit tests (Phases 2–8, in-memory SQLite)
└── frontend/
    └── src/
        ├── components/      # AppShell & UI primitives
        ├── context/         # Theme & Workspace contexts
        ├── pages/           # Module pages
        └── services/        # Axios API client
```

*(Note: `portfolio/` is a separate standalone personal portfolio project in the workspace root.)*

## Local Setup

### 1. Start PostgreSQL

```bash
docker compose up -d postgres
```

### 2. Backend (FastAPI + Alembic)

```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS / Linux:
# source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env   # Adjust DATABASE_URL / FRONTEND_URL if needed
alembic upgrade head
uvicorn app.main:app --reload
```

API runs at `http://localhost:8000` (interactive docs at `http://localhost:8000/docs`).

### 3. Frontend (React + Vite)

```bash
cd frontend
npm install
cp .env.example .env   # Set VITE_API_URL=http://localhost:8000
npm run dev
```

Frontend runs at `http://localhost:5173`.

## Verification

### Backend Tests

Tests run against an isolated in-memory SQLite database (no live Postgres required):

```bash
cd backend
.\.venv\Scripts\python.exe -m unittest discover -s tests -v
```

### Frontend Production Build

```bash
cd frontend
npm run build
```

### Database Migration History

- `0001_phase2_core_shell` — `workspace_settings`, `daily_checkins`, `inbox_items`
- `0002_phase3_tasks_projects` — `projects`, `tasks`
- `0003_phase4_habits_routines` — `habits`, `habit_logs`
- `0004_phase5_goals_milestones` — `goals`, `goal_milestones`, goal foreign keys on `tasks`/`habits`
- `0005_phase6_journal_notes` — `journal_entries`
- `0006_phase7_8_health_reviews` — `workouts`, `health_logs`, `reviews`
