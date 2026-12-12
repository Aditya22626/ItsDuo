# ItsDuo

An independent, original full-stack educational recreation of a Duolingo-style German learning experience, built for the SDE assignment. Not affiliated with Duolingo. All course content, SVG illustrations, and implementation in this repository were created for this demo. AI-assisted development is permitted by the brief; review and understand the implementation before submission.

## Features

- Three themed German units, 12 skills, 24 lessons, 120 exercises in SQLite.
- Winding learning path with locked, available and completed skills; two lessons per skill and a progress ring.
- Five exercise types: choice, word-bank translation, pair matching, blank and typed translation. German browser speech synthesis, when supported.
- Server-side checking, correct/incorrect footer, retry after mistakes, five hearts, failure screen, practice and free mock refill.
- Persistent per-browser learner, completion history, XP, streaks, daily activity, gems, editable goal and profile. Seeded leaderboard with live personal score.
- Daily quests, calculated achievements, guidebook, original owl, responsive navigation and light/dark themes.

## Local setup (macOS)

Requirements: Node.js 22 LTS (or another supported Next.js version), npm, Python 3.10–3.13 (3.12 recommended), Git. No external API key or database service is required. Unzip the archive, open the **ItsDuo** folder in VS Code, and start two terminal tabs. Run all commands from the paths shown; don't create extra nested ItsDuo folders.

Terminal 1 — starting from the project root:

```bash
cd backend
python3 --version
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
python -m pip install -r requirements.txt
python -m unittest -v test_api
python -m uvicorn main:app --reload --host 127.0.0.1 --port 8000
```

Open http://localhost:8000/docs for interactive Swagger API documentation. Health: http://localhost:8000/health. SQLite is initialized on API startup at `backend/data/itsduo.sqlite3`. Content seeding is idempotent. You can use `sqlite3 data/itsduo.sqlite3` in another terminal to inspect tables (not required).

Terminal 2 — from project root (new VS Code terminal):

```bash
cd frontend
node -v
npm -v
cp .env.example .env.local
npm install
npm run typecheck
npm run dev
```

Open http://localhost:3000. Click the green star, then START. Your initial learner has 30 XP, a 1-day streak, 450 gems, 5 hearts and one lesson completed. The first skill has 1 of 2 lessons complete. Finish the available lesson to see the completed gold skill and next unlocked skill. Name is editable in More → Settings. The same browser retains its anonymous learner UUID in localStorage. Use an incognito window for another learner. Stop either server using Ctrl+C.

For production verification, stop the dev frontend and run:

```bash
npm run build
npm start
```

If port 3000 is taken, use `npm run dev -- --port 3001`. If port 8000 is taken, pick another backend port and update `frontend/.env.local`, then restart Next.js. If the UI cannot connect, visit the backend `/health`, check the API URL and CORS. If Python is not installed or the default is incompatible, install Python 3.12 using Homebrew (`brew install python@3.12`) and use `python3.12 -m venv .venv` in place of the venv command. Use `npm audit` to inspect your resolved dependency versions before deployment.

## Project structure

```
ItsDuo/
├── .gitignore
├── README.md
├── INTERVIEW.md
├── backend-test-results.txt
├── backend/
│   ├── main.py          # FastAPI endpoints and game rules
│   ├── db.py            # SQLite connection, schema, initialization, learner stats
│   ├── seed.py          # German curriculum / exercise generation
│   ├── test_api.py      # Temporary-DB integration tests
│   ├── requirements.txt
│   ├── Dockerfile       # Railway/Render container deployment
│   └── .dockerignore
└── frontend/
    ├── app/
    │   ├── layout.tsx   # root layout and metadata
    │   ├── page.tsx     # learning path, navigation and learner views
    │   └── globals.css  # original responsive design system
    ├── components/
    │   ├── Art.tsx       # reusable SVG icons and mascot wrapper
    │   └── LessonPlayer.tsx
    ├── lib/api.ts        # typed API client, persistent anonymous identity
    ├── public/owl.svg    # original owl illustration
    ├── .env.example
    ├── next.config.ts
    ├── package.json
    └── tsconfig.json
```

Generated directories (`node_modules`, `.next`, `.venv`, `data`) and local environment files should not be committed. The npm lockfile is generated on first `npm install`; commit it for reproducibility.

## Architecture

```mermaid
flowchart LR
    A[Next.js client views] -->|JSON REST + X-Learner-ID| B[FastAPI routes]
    B --> C[Progress and grading rules]
    C --> D[(SQLite WAL)]
    D --> B
    B --> A
```

React owns temporary UI state (current selection, word bank, feedback, current view). FastAPI owns authoritative game state. The browser never receives correct answers until grading, and cannot directly set XP or completion flags. FastAPI serializes mutations with `BEGIN IMMEDIATE`; the session revision rejects stale or duplicate answer submissions. Correct answers advance the cursor; incorrect answers retain the same exercise for retry and deduct a heart in learn mode. A completion, XP award and activity update are atomic in one transaction. Practice uses previously completed lessons, earns 10 XP and restores one heart; mistakes in practice do not cost hearts. A newly completed lesson earns 15 XP plus 5 if perfect; a repeated completed lesson earns 10 XP. Completion increments daily lessons, awards five demo gems, and updates the streak at most once per server calendar day.

## Database schema

```mermaid
erDiagram
    UNITS ||--o{ SKILLS : contains
    SKILLS ||--o{ LESSONS : contains
    LESSONS ||--o{ EXERCISES : contains
    USERS ||--o{ COMPLETIONS : earns
    LESSONS ||--o{ COMPLETIONS : records
    USERS ||--o{ ACTIVITY : tracks
    USERS ||--o{ SESSIONS : starts
    LESSONS ||--o{ SESSIONS : attempts
```

| Table | Primary key | Important columns |
|---|---|---|
| units | id | title, color, guide |
| skills | id | unit_id FK, title |
| lessons | id | skill_id FK, number |
| exercises | id | lesson_id FK, position, kind, prompt, stimulus, options JSON, answer JSON |
| users | id | name, xp, streak, last_active, hearts, gems, goal |
| completions | user_id + lesson_id | user/lesson FKs, completed_at |
| activity | user_id + day | user FK, xp, lessons |
| sessions | id | user_id FK, lesson_id FK, mode, cursor, revision, mistakes, status, reward |

Normalized relational hierarchy, foreign-key enforcement per connection, unique completion per learner/lesson and unique activity record per learner/day. JSON is used for heterogeneous exercise options and accepted answers. SQLite WAL allows concurrent readers; the application uses one connection per request and serializes writes. Lock/unlock is derived from completion rows rather than duplicated flags. Schema is created on startup; there is no migration framework because this is a small v1 assignment.

## REST API

All `/api` requests accept `X-Learner-ID`. Swagger calls without that header use the shared `demo-learner`, while the actual UI generates a random per-browser UUID. This is demo identity, not secure authentication.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | /health | Health check |
| GET | /api/dashboard | User stats and skill path with derived state |
| GET | /api/leaderboard | Seeded rankings plus personal XP |
| PATCH | /api/profile | Set display name and daily goal |
| POST | /api/hearts/refill | Mock refill to 5 hearts |
| POST | /api/sessions | Start a permitted lesson or practice |
| POST | /api/sessions/{id}/answer | Grade answer and advance/retry, or finish |

Sample API calls (new demo learner):

```bash
curl http://localhost:8000/api/dashboard -H 'X-Learner-ID: viva-demo'
curl -X POST http://localhost:8000/api/sessions -H 'X-Learner-ID: viva-demo' -H 'Content-Type: application/json' -d '{"lesson_id":2,"mode":"learn"}'
```

Copy the `id` and `revision` from the session response, then send an answer. For the first available lesson the first question is `Danke` (answer `Thank you`). The JSON answer for a match exercise is a dictionary mapping the German phrase to its English equivalent. HTTP 403 indicates locked lesson; 409 indicates no hearts or stale/finished session; 404 means a missing lesson/session; 422 indicates request validation failure.

## GitHub and deployment

1. Create an empty **public** GitHub repository named `ItsDuo` (no initial README). From the extracted project root:

```bash
git init
git add .
git status
git commit -m "feat: implement ItsDuo German learning platform"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/ItsDuo.git
git push -u origin main
```

2. **Railway backend**: https://railway.com → New Project → Deploy from GitHub → select the repo. In the service settings, set Root Directory to `/backend`; Railway finds `backend/Dockerfile`. Attach a persistent volume to that service with mount path `/data`. Set environment variable `DATABASE_PATH=/data/itsduo.sqlite3`. Keep the service at one replica. Generate a public domain under Networking. Verify `https://YOUR-BACKEND-DOMAIN/health` and `/docs`. The Dockerfile uses the host-provided `PORT` or 8000. If manually setting an exposed target port, match the running service. Railway volume availability and pricing depend on your plan; verify before choosing a service. Render with a persistent disk is an alternative; use the same mount path and Dockerfile. **Do not put the SQLite file on an ephemeral filesystem or a stateless serverless function**, or progress can disappear on restarts/redeploys.
3. **Vercel frontend**: https://vercel.com/new → import the same repository. Set Root Directory to `frontend`, framework Next.js. In Environment Variables set `NEXT_PUBLIC_API_URL` to your actual backend HTTPS URL (no `/api` suffix). Deploy. If you change that URL, redeploy the frontend because it is embedded at build time. After the frontend URL is ready, set backend `CORS_ORIGINS` to that exact origin, e.g. `https://itsduo-example.vercel.app`, and redeploy. For local development the backend defaults to `*` for this anonymous demo.
4. Open the deployed site in an incognito window. Finish a lesson, refresh and confirm progress. Check the public repo contains both folders and documentation. Submit the public GitHub URL and actual hosted frontend URL via the provided assignment form. Use the original recipient email.

Official deployment references: https://docs.railway.com/volumes ; https://docs.railway.com/builds/dockerfiles ; https://vercel.com/docs/monorepos ; https://vercel.com/docs/environment-variables/framework-environment-variables .

## Acceptance checklist

- Open learning path; see partial ring, locked nodes, stats, German flag and owl. Click locked node: it explains the prerequisite.
- Start available lesson; solve all five exercise types; submit an incorrect answer; confirm heart decreases, retry the same exercise.
- Complete lesson; confirm XP and completion, next skill unlocks and daily quests update. Refresh: progress remains.
- Fail a lesson by five mistakes from full hearts; practice a completed lesson to regain one heart, or refill for free.
- Open leaderboards, quests, profile and settings. Change goal and name; refresh. Toggle dark mode and German audio. Check narrow/mobile viewport.
- In a new incognito browser confirm a separate learner. Inspect database with Swagger and SQLite. Check `npm run build` and run tests.

## Assumptions and limitations

- This is an independent demo, using original artwork, no official logos or proprietary font/assets. It is a close UI recreation, not a verified pixel-perfect copy. Browser font availability varies.
- Anonymous UUIDs are not authentication or authorization for sensitive data. Real production would require auth, rate limiting, stronger session recovery and abuse protection. Leaderboard competitors are seeded, not other real learners. The profile's achievements are derived from durable stats.
- Streak and daily activity use the backend server's local calendar date. No timezone selection. Hearts use the permitted mock refill/practice model, not hourly regeneration. No real purchases, friends or speech recognition. Audio depends on browser German voice support. No legendary/timed mode.
- Reloading during a lesson returns to the path; hearts and already earned rewards persist. Starting another session abandons the previous session. One-page Next.js client view navigation is used for the demo.
- The backend integration suite passed in the creation environment. Frontend npm installation/build and browser testing were not possible there due to blocked registry/DNS access. Run the local checks before submission. No hosted URL or public repository is created automatically by the ZIP.
