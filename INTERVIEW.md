# Evaluation interview preparation

Read every file, run the application and make at least one improvement you can explain. These notes describe this implementation, not a claim that you've personally written every line without AI.

## Explain the project in 60 seconds

ItsDuo is a full-stack German learning platform that recreates the learning loop of Duolingo. Next.js with TypeScript renders a gamified skill path and five exercise interactions. FastAPI validates answers and manages hearts, XP, daily streaks, and lesson progression. SQLite stores content and learner progress using relational tables. A browser UUID identifies the anonymous demo learner, allowing progress to persist after refresh. The backend grades answers, blocks locked lessons and rejects stale submissions. A completed lesson atomically updates the completion record, XP, daily activity and streak. The app includes profile statistics, daily quests, a seeded leaderboard, practice and a mock refill.

## Be ready to explain any API

Example: POST `/api/sessions/{id}/answer`.
1. Pydantic validates `revision` and `answer` (text or a mapping).
2. The header identifies the learner; the server finds the session belonging to that learner.
3. A SQLite immediate transaction serializes concurrent writes. Reject missing/ended session or stale revision.
4. Read expected answer from the current exercise. Normalize case, punctuation and whitespace for text; compare dictionary exactly for matching.
5. If incorrect, deduct a heart in learn mode; with zero hearts, mark failed. Otherwise keep the cursor so the learner retries. Practice is exempt from heart deduction.
6. If correct, advance cursor. At last exercise, mark complete, insert unique completion if new, calculate XP, update streak and daily activity in one transaction. Increment revision and return feedback plus next session state.
7. React displays the feedback bar until the learner presses Continue. It uses the returned authoritative state instead of calculating rewards locally.

## Likely viva questions

- Why Next.js? Mandatory stack; file-based App Router and client React components for rich interaction. TypeScript types make API/UI contracts explicit.
- Why FastAPI? Mandatory Python choice; Pydantic validation, type hints, automatic Swagger docs and straightforward HTTP routes.
- Why SQLite? Embedded file database meets assignment scope, requires no separate database process. It is less suited to high write throughput and distributed replicas.
- Why transactions? Heart deductions, completion, XP and streak should be consistent even if two requests arrive simultaneously. SQLite rolls back if an exception occurs.
- How is double XP prevented? Session revision and status guard duplicate submissions; the completion composite key prevents duplicate first-time rewards. Intentional reviews earn smaller XP.
- Why not store unlocked boolean? It is derived from prerequisites and completion records; no duplicate state can drift.
- How are streaks handled? Same-day completions preserve streak; consecutive days add one; a gap resets to one on new activity, and dashboard reports zero before new activity.
- How do hearts work? Five max, one deducted per wrong normal answer, failure at zero. Practice and mocked refill restore hearts.
- How is progress isolated? UUID per browser in localStorage; API keys data by learner ID. This is not secure authentication. Production requires real identity and authorization.
- What is CORS? Browser cross-origin policy. FastAPI allows the frontend origin (wildcard in local demo). It is not an authentication mechanism.
- Why a persistent volume? SQLite is a file; ephemeral deployment storage can erase state on restart. Mount `/data` and use a single writer service.
- How did you test? `python -m unittest -v test_api` with FastAPI TestClient and temporary databases covers all lessons, lock state, streak, XP, wrong answers, refill, practice, duplicate answers, settings and learner isolation. Frontend still needs real local build and browser verification.
- What would you add for production? Real auth, secure sessions, account recovery, PostgreSQL if scaling, accessible focus-managed dialogs, spaced repetition, alternate accepted translations, timezone-aware activity, retry/reconnect, automated UI tests, migrations and monitoring.

## Trace these files yourself

- `seed.py`: unit tuples and the exercise generator; trace one word through all exercise types.
- `db.py`: context manager, schema, idempotent seed and default learner creation.
- `main.py`: dependency, course state machine, API routes and transaction boundaries.
- `lib/api.ts`: local learner ID, JSON fetch, error handling and TypeScript contracts.
- `app/page.tsx`: data load, tab navigation, node state, progress bars and profile.
- `LessonPlayer.tsx`: selections, word-bank indices, pairs mapping, CHECK/CONTINUE, feedback and result.
- `globals.css`: responsive breakpoints, theme variables, depth effects and accessibility.

## Suggested five-minute demo

Show the path and locked state; finish a lesson with one mistake, explain the response and XP; show the next unlock and daily quests; refresh to show persistence; demonstrate practice/refill; show profile, leaderboard, dark mode and Swagger. Have the database schema and README open for questions.
