# ItsDuo voice upgrade

## Apply to your existing project

Extract `ItsDuo-Voice-Upgrade.zip` into your existing **ItsDuo** root (merge folders and replace matching files). The archive has root-relative paths, not a nested ItsDuo folder. Stop the frontend first. Back up or commit your own modifications before overwriting: `frontend/app/page.tsx`, `frontend/app/globals.css`, and `frontend/components/LessonPlayer.tsx` are complete replacements based on the original archive. Backend and database are untouched. New files are `frontend/components/AudioControls.tsx`, `frontend/lib/speech.ts`, `frontend/lib/german-audio.json`, and `scripts/generate_german_audio.py`.

From the root:

```bash
cd frontend
npm run typecheck
npm run dev
```

No new npm packages. Test a lesson, both speaker buttons, a German match card, and a type-answer feedback panel. In More → Settings → Preferences, choose a German voice and preview it. Turning German audio off disables playback. Audio stops when changing exercises or exiting a lesson. Voice selection is stored per browser.

## Free local improvement (browser voices)

On macOS, open System Settings → Accessibility → Read & Speak (or Spoken Content on older releases). Choose German as the speech language, manage/download a high-quality German system voice, then reload the browser. ItsDuo filters voices to German and prefers voices whose names suggest neural/natural/premium/enhanced quality; naming is a heuristic, not a quality guarantee. Browsers expose different voices. If no German voice exists, the UI explains what to do instead of reading German with an English voice.

## Optional: consistent neural audio for the deployed demo

Create a Speech resource (Azure AI Speech, not an LLM deployment) in Azure Portal. Get its region and key from Keys and Endpoint. Check pricing, subscription eligibility and applicable terms for publishing generated audio. The script sends only seeded lesson text, not personal learner data. No key goes into the browser, source code, or Git repository. No runtime cloud speech requests are necessary.

From the ItsDuo root, in zsh on Mac:

```bash
export SPEECH_REGION="eastus" # example only; replace with actual resource region
read -s 'SPEECH_KEY?Paste Speech key: '
export SPEECH_KEY
export SPEECH_VOICE="de-DE-KatjaNeural"
python3 scripts/generate_german_audio.py --dry-run
python3 scripts/generate_german_audio.py
unset SPEECH_KEY
```

Alternatively use `de-DE-ConradNeural`. The script uses the Python standard library. It generates MP3s under `frontend/public/audio/de/` and updates `frontend/lib/german-audio.json`. Reruns reuse successful files for the same voice. A failed run can be retried. In Automatic mode, the frontend prefers these recordings, falling back to German browser voices if a clip is unavailable. Slow playback uses a reduced playback rate while preserving pitch where supported. An explicitly selected system voice overrides static recordings.

Restart Next.js after generation. To publish, include the generated files and manifest in your Git commit, subject to the provider terms. Do not commit the key. Deploy your frontend again. No Railway or database changes are necessary.

## Verification status

No Azure credentials or browser runtime were available during authoring; no neural MP3 recordings are included. The optional generator can be tested first with `--dry-run`. Browser quality and actual playback need testing on your Mac. A full Next.js build requires installed project dependencies.
