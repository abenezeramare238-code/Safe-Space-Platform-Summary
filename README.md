# Calculator / Case desk

A help and reporting app for women in Hawassa, disguised as a calculator, and a web dashboard for caseworkers.

| Folder | What it is |
|---|---|
| `mobile/` | Survivor app: Expo SDK 54, React Native, TypeScript |
| `backend/` | API: FastAPI, SQLAlchemy 2, PostgreSQL 16, Alembic, tests |
| `dashboard/` | Staff website: Next.js, Tailwind, shadcn/ui, Phosphor Icons |

**This is not ready for real survivors.** Read [Before real use](#before-real-use) first.

## 1. Start the backend and dashboard

You need Docker Desktop (or Docker Engine with Compose v2) and Python 3.

```bash
python3 scripts/generate_env.py     # creates .env with fresh random keys
docker compose up --build
```

- Dashboard: http://localhost:3000
- API: http://localhost:8000/health (API docs at `/docs` in development)

To turn on the AI advisor, put your Addis AI key in `.env` as `ADDIS_API_KEY`, then run `docker compose up -d`. Without a key the app calmly offers a report or a call instead.

No Python? Copy `.env.example` to `.env` and fill the four empty secrets: `POSTGRES_PASSWORD`, `JWT_SECRET` and `PIN_PEPPER` with long random text (letters and digits, 32 or more), and `FERNET_KEY` with the output of `docker run --rm python:3.13-slim python -c "import base64,os;print(base64.urlsafe_b64encode(os.urandom(32)).decode())"`.

### Demo accounts

| Who | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `Demo-Admin-2026` |
| Caseworker, EECMY-DASSC | `abeba@example.com` | `Demo-Dassc-2026` |
| Caseworker, Hawassa Safe Haven | `chaltu@example.com` | `Demo-Haven-2026` |

All demo people, contacts and the demo case are invented. The one demo case opens with PIN `482915`; its code differs on every installation, and a caseworker can read it on the dashboard.

## 2. Run the app on a phone

You need Node.js 20 or newer. The phone and computer must be on the same Wi-Fi.

```bash
cd mobile
npm ci
npx expo start
```

1. Install **Expo Go for SDK 54**. The iPhone App Store version is SDK 54. On Android, if Expo Go says the project is incompatible, get the SDK 54 version from https://expo.dev/go.
2. Scan the QR code with Expo Go (Android) or the Camera (iPhone).
3. The app finds the backend by itself, at port 8000 on the computer running Expo. If it cannot, allow port 8000 through the computer's firewall, or copy `mobile/.env.example` to `mobile/.env` and set `EXPO_PUBLIC_API_URL`, for example `http://192.168.1.20:8000`.

**Expo Go does not show the disguise.** The icon, name and splash screen belong to Expo Go there. For the real calculator icon, build an installable app:

```bash
npm install -g eas-cli
eas login
eas env:create --name EXPO_PUBLIC_API_URL --value https://YOUR-API --environment preview --visibility plaintext
eas build --platform android --profile preview --environment preview   # gives an APK to install
```

An installed build needs an **https** API address, because Android blocks plain http. Change `com.example.calculator` in `mobile/app.json` first.

### Things to try

1. First launch: language, privacy, PIN, location. Then type the PIN on the calculator and press `=`.
2. Type a wrong PIN and press `=`. It is only a sum.
3. Sign in to the dashboard as both caseworkers in two browsers, then press Emergency on the phone. Both sound the alarm until one responds.
4. Turn on flight mode and press Emergency. The message app opens with the number and place filled in.

**The Police 991 button is real.** Do not press it in a demo.

## 3. Tests

```bash
docker compose exec backend python -m pytest -p no:cacheprovider   # 42 tests, uses its own temporary database
cd mobile && npm test                                              # calculator, PIN, SMS and chat logic (Node 22.18+)
cd mobile && npm run typecheck
cd dashboard && npm ci && npm run typecheck && npm run lint && npm run build
```

## How it works

**Roles.** The survivor app has no staff link or hidden route. Each staff route checks the role on the server, and each caseworker query is filtered by `organization_id`. A case in another organization answers "not found", the same as one that does not exist.

**Admin.** No admin route reads a survivor field. Reports are only counted. A test calls every admin list and checks that no survivor data or case code appears.

**Assignment.** A report goes to the default organization and to the active caseworker who was assigned longest ago. A database lock keeps this fair when reports arrive together. With no active caseworker it waits in the Unassigned queue. Turning an account off sends its open cases back there.

**Emergency.** All active caseworkers in *all* organizations get the place, time and code, nothing else. The first to press "I am responding" takes the case into their organization, and the alarm stops for everyone. Open alarms live in the database. The dashboard uses a WebSocket and also polls, so an alarm still arrives if the live connection drops.

**Encryption.** Report text, name, address, phone, contact note and caseworker notes are Fernet ciphertext in PostgreSQL. PINs and passwords are Argon2 hashes; PINs are also mixed with a secret from `.env`. Coordinates, status and times are stored readable, as the brief's table design requires.

**On the phone.** The PIN hash and one random key are in SecureStore. Chat, contacts, case codes and settings are files encrypted with that key. The app locks when it goes to the background, blocks screenshots, and is left out of Android backups. If she reinstalls on iPhone, old Keychain data is erased.

**AI.** `services/knowledge.py` picks verified entries for the system prompt. For pgvector later, write another class with the same `retrieve` method; the chat API stays the same. Audio is held in memory only, never on the server's disk. The phone deletes the recording as soon as the transcription call ends, whether it worked or not.

### Languages and Addis AI

| | Chat | Speech to text | Read aloud |
|---|---|---|---|
| Amharic | Direct | Addis AI | Addis AI |
| English | Model answers in Amharic, then translated | Addis AI | The phone's own voice, because Addis AI has no English voice |
| Sidama | Translated to Amharic and back | Addis AI | Addis AI |

Addis AI documents only Amharic and Afaan Oromo as chat languages. Its pages **disagree about Sidama translation**: the introduction lists it, the translation page does not. If it is refused, Sidama chat shows the fallback (report form or call), while Sidama voice and reports still work. Test this first with your key.

### Choices made where the brief was open

- **Expo SDK 54**, because it is the last SDK with `expo-av` and the one App Store Expo Go supports. `expo-av` is deprecated; move to `expo-audio` when you upgrade.
- **Case codes** are `HW-` plus four letters or digits, not only digits: about 920,000 codes instead of 10,000. Five wrong PINs lock a case's lookup for 15 minutes.
- **Case PIN** is the app PIN she has when she sends the report. Changing the app PIN does not change older cases; the app says so.
- **Extra columns** beyond the brief support emergency acknowledgement, location accuracy, safe retries, lookup locks, sign-out and "how is it safe to contact you".
- **Case codes are also saved inside the app**, encrypted, so she need not write them down.
- **Easy PINs** such as 123456 are refused, since anyone may type them on a calculator.

## Before real use

**People must check**
- **Law:** entries were summarised from an English copy of the Criminal Code (Proclamation 414/2004) and not checked by a lawyer or against later amendments. Article 620 covers rape "outside wedlock", and the knowledge base says so.
- **Amharic:** the app text, FAQs, legal summaries and danger words were not written by a native speaker. Have one review all of them.
- **Sidama:** there is no Sidama button text or FAQ. Sidama users see Amharic buttons. Supply a set in `mobile/lib/strings.ts`.
- **Hotlines:** 7711 and 991 came from UNFPA and UK government pages. Call them. No confirmed Hawassa-specific number was found, so none is included.
- **Contacts:** replace every DEMO number. The emergency SMS number must be a mobile that someone watches day and night.
- **"Who will see it":** the notice names EECMY-DASSC. If you change the default organization, change `before` in `strings.ts`.

**Known limits**
- The alarm works only while a caseworker has the dashboard open with sound on. There is no phone or SMS alert to staff, so agree who watches it at night.
- Location and microphone permission can be seen in phone settings. SMS, calls and Telegram leave traces in those apps, and the app warns about this. The phone's keyboard may learn typed words.
- A disguised app may be refused by Google Play or the App Store. Plan private distribution.
- Addis AI receives chat text and voice. Its pages did not state how long it keeps them, and transcripts can be recovered there for 24 hours. Get a written agreement.
- An admin can create a caseworker account in any organization, and so could give themselves access. Limit and review who is admin.
- Phone users share internet addresses on mobile networks. If real reports are refused as "too many", raise the limits in `backend/app/routers/reports.py`.
- The API must run as one process, because live alerts are held in memory.

**Going live**
- Use a new server and database, and set `ENVIRONMENT=production`, `SEED_DEMO_DATA=false`, `COOKIE_SECURE=true` and `DASHBOARD_ORIGINS=https://your-dashboard`.
- Put both services behind an https proxy that passes WebSockets, and set `FORWARDED_ALLOW_IPS` to that proxy's address so rate limits see real addresses. Choose a domain name that does not reveal the purpose.
- Create the first admin: `docker compose exec backend python -m app.cli setup --organization "EECMY-DASSC" --name "Full name" --email you@your-domain`
- Back up the database and keep `FERNET_KEY` somewhere separate. Without it, reports cannot be read.
- Have the system security-tested and reviewed by GBV specialists.

## What was and was not tested

Checked on 26 December 2026, on Linux.

**Run and passed**
- All 42 backend tests on a real PostgreSQL 16, including the ones the brief lists.
- Database migration, demo data, dashboard type check, lint and production build.
- The dashboard in Chromium against the live API: sign-in, forced password change, live alerts, alarm in both organizations, responding, status, escalation, content editing, JSON import and export.
- Mobile logic tests, type check, and Android and iOS JavaScript bundles.
- Survivor screens in Chromium against the live API, with stand-ins for SecureStore, files, SMS and screenshot blocking.

**Not tested**
- **A physical phone or emulator.** SecureStore, GPS, SMS, recording, playback, screenshot blocking, the lock on leaving the app and the installed icon have not run on a device. Test these first.
- **The real Addis AI service.** There was no key or network access. The code follows the public documentation, and tests use a stand-in.
- **The Docker images.** Docker Hub was not reachable, so only the Compose file's syntax was checked. The same commands were run directly instead.
- **The alarm by ear.** The siren code ran without errors; use "Test the alarm sound" on each computer.
- iOS builds, load, screen readers and slow networks.
