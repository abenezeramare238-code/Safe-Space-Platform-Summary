# Safety app (demo)

**Use made-up data only. Not ready for real survivors.**

## What was checked
- Backend: 7 automated tests pass on PostgreSQL 16 and Python 3.12 (AI calls faked).
- Dashboard: `next build` succeeds. Not clicked through in a browser.
- Mobile: JavaScript bundles for Android and iOS. **Never run on a phone or emulator.**
- Addis AI: **never called for real.** Response shapes come from its docs.

## Requirements
Python 3.12, PostgreSQL 16, Node.js 22+, an Addis AI API key. For native builds: Android Studio, or a Mac with Xcode for iOS.

## 1. Backend
Create a database and user. Copy `.env.example` to `.env` and fill it in. From `backend/` (bash):

    python -m venv .venv && . .venv/bin/activate
    pip install -r requirements.txt
    set -a; . ../.env; set +a
    python seed.py
    uvicorn app.main:app --host 0.0.0.0 --port 8000

Tests **delete all tables**, so use a separate database: `python -m pytest -q`

## 2. Dashboard
From `dashboard/`: copy `.env.example` to `.env.local`, then `npm install && npm run dev`. Open http://localhost:3000

## 3. Mobile, on a real phone
From `mobile/`: copy `.env.example` to `.env`, set your computer's Wi-Fi IP, then `npm install && npx expo start`. Scan the QR code with Expo Go if it supports this Expo SDK. Otherwise use `npx expo run:android` or `npx expo run:ios --device`.
The calculator name and icon appear only in a native build, not in Expo Go. A release build needs an HTTPS server.

Check on each phone: PIN unlock, lock on leaving the app, exit stops audio, alert online and in airplane mode (SMS), recording, playback.

## Demo accounts (password: your DEMO_PASSWORD)
- admin@example.com
- partner.a@example.com (case 00000001, PIN 1234)
- partner.b@example.com (case 00000002, PIN 1234)

Partner isolation: sign in as A, then B. Each sees only its own case.

## Law knowledge base
`backend/law.json` is **empty**, because I can't supply legally reviewed text. Add entries as `[{"title": "", "source": "", "text": "", "reviewed_by": ""}]`. Only entries with `reviewed_by` are used. Until then the AI has no approved law to rely on.

## Not finished or limited
- Sidama interface text is not written (English shows). Sidama has no AI chat; add checked Sidama FAQs in the dashboard. Amharic text and danger words need native review.
- English: replies are untested; no read-aloud.
- Alerts appear in the dashboard (refreshes every 20 s). No push, sound or SMS to staff unless the phone is offline and she sends it.
- App reports always go to the default organization; there is no organization picker.
- FAQs are not saved for offline use. The dashboard adds and deletes contacts and FAQs but does not edit them.
- Design is simple: colours and flower symbols, no wave artwork.
- Calculator PIN guesses are not limited. On iOS the stored PIN may survive reinstalling.
- Rate limits are in memory. No database migrations, staff view audit or backups.
- SMS and calls remain in the phone's history. Apple and Google may reject a disguised app.
- Addis AI receives her text and voice and may keep transcripts for a time.
