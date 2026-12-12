# ItsDuo — Sound effects upgrade

Install after the previous voice upgrade. From the ItsDuo root, stop the frontend and backend, back up any local edits, then run:

```sh
unzip -o ~/Downloads/ItsDuo-Sound-Effects-Upgrade.zip
```

This patch does not contain or overwrite `frontend/lib/german-audio.json`, `frontend/public/audio/de/`, or SQLite data. It replaces `frontend/app/page.tsx`, `frontend/app/globals.css`, `frontend/components/LessonPlayer.tsx`, `backend/main.py`, and `backend/test_api.py`; it adds `frontend/lib/feedback-sound.ts` and this guide. No dependencies, API keys, database migrations or paid services are needed.

## Restart and test

Terminal 1 (from root):

```sh
cd backend
source .venv/bin/activate
python -m unittest -v test_api
python -m uvicorn main:app --reload --port 8000
```

Terminal 2 (from root):

```sh
cd frontend
npm run typecheck
npm run dev
```

In Settings, enable Sound effects (on by default). Use the two preview buttons. In a lesson, submit a correct and incorrect answer, then try correct and incorrect matching pairs. A wrong pair costs a heart in normal lessons and keeps previous correct pairs; practice mode does not deduct hearts. Finish all pairs and click CHECK to advance. Final correct answer plays a celebratory cue. German audio is separately controlled; active pronunciation stops when feedback plays. Turn effects off and repeat to verify silence. Run `npm run build` before deployment.

## Implementation

`feedback-sound.ts` creates short original ascending, descending and celebratory tones using Web Audio oscillators and smooth gain envelopes. AudioContext is unlocked in the user's click or keyboard handler before awaiting the API. The grading response triggers the sound. Unsupported audio or browser restrictions must not block lessons.

`POST /api/sessions/{id}/match` takes `{revision,left,right}` and returns `{correct,session}`. It verifies learner ownership, current session revision, active exercise type and word membership. Incorrect matches deduct one heart in learn mode and increment mistakes and revision transactionally; practice does not deduct hearts. Correct pairs leave the cursor and revision unchanged. Final full-map grading still occurs through the existing answer endpoint. Pair selections are transient UI state, not persisted separately.

Backend integration tests: 8 passed in isolated temporary SQLite databases. Standalone TypeScript sound module strict type check and changed TSX syntax checks passed. Full Next.js typecheck/build and actual speaker playback were not tested here; verify locally. If sound does not play, check browser/site audio settings, volume and the Sound effects toggle. Deploy both frontend and backend from the same commit so the new endpoint is available.
