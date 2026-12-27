# Safe Space

**Gender-based violence reporting platform for Hawassa**

A help and reporting app for women, disguised as a calculator, and a web dashboard for EECMY-DASSC caseworkers.

| Folder | What it is |
|---|---|
| `mobile/` | Survivor app: Expo SDK 54, React Native, TypeScript |
| `backend/` | API: FastAPI, SQLAlchemy 2, PostgreSQL 16, Alembic, tests |
| `dashboard/` | Staff website: Next.js, Tailwind, shadcn/ui, Phosphor Icons |

**This is not ready for real survivors.** Read [Before real use](#before-real-use) first.

## Updating from an earlier version

Keep your `.env` file. It holds the keys to your database, and a new one cannot open the old data.

1. Stop everything with `Ctrl + C`, in the Expo window too.
2. Unzip the new version into a **new, empty** folder. Do not unzip over the old one: files that no longer exist would stay behind and break the build. Then give the new folder the **same name** as your old one (move the old one away first), because Docker finds your database by that name.
3. Copy `.env` from the old folder (next to `docker-compose.yml`) into the new one. If you made `mobile/.env`, copy it too.
4. In the new folder: `docker compose up --build`
5. In the new `mobile` folder: `npm ci`, then `npx expo start --clear`

The database updates itself on start. If you do not need the old demo data, the folder name does not matter.

Staff, reports and contacts from other organizations move to EECMY-DASSC. Do **not** run `generate_env.py` again.

## Quick start on Ubuntu, without Docker

You need Python 3.12+, Node.js 20+ and PostgreSQL 16+.

```bash
bash scripts/setup.sh    # once
bash scripts/start.sh    # every time; Ctrl+C stops everything
```

In this setup the keys are in `backend/.env`, so put `ADDIS_API_KEY` there. Logs are in `.logs/`.

## 1. Start the backend and dashboard with Docker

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
| Caseworker | `abeba@example.com` | `Demo-Dassc-2026` |
| Caseworker | `chaltu@example.com` | `Demo-Chaltu-2026` |

If you updated from the first version, Chaltu keeps the old password `Demo-Haven-2026`.

All demo people, contacts and the demo case are invented. The one demo case opens with PIN `482915`; its code differs on every installation, and a caseworker can read it on the dashboard.

### Invite caseworkers

1. Sign in as the admin and open **Caseworkers**, then **Invite**.
2. Type the email and choose when it expires: 1 day, 7 days, 15 days or no time limit.
3. With email set up, the invitation is sent. Without it, copy the link and send it yourself.
4. The caseworker opens the link, chooses a password and fills in their own name, phone, role and languages. Cases open only after that.

To send real email, fill in the `SMTP_` values in `.env` and run `docker compose up -d`. For Gmail use `smtp.gmail.com`, port `587`, and an app password.

A link points to the first address in `DASHBOARD_ORIGINS`. While that is `http://localhost:3000` it opens **only on the computer running Docker**. To invite someone on the same Wi-Fi, set it to `http://YOUR-IP:3000,http://localhost:3000` and restart.

### Announcements

Under **Announcements** the admin writes to all caseworkers or only to chosen ones. The message opens on their screen at once, or at the next sign-in, and stays under the bell. The admin sees who has read it. It never covers an emergency alarm: it waits until the alarm is answered. "All" means the caseworkers who are active at that moment. Never write about a person who reported.

### Alarm sound

Under **Settings**, System, the admin chooses one of five alarm sounds and can listen to it. Open dashboards take it at once. All five loop until someone answers, and none can be switched to silent.

**Upload audio** takes a file from the admin's own computer: MP3 or WAV, up to 3 MB. Choose the file, listen, then press **Save settings**. The file is kept in the database, so every caseworker's dashboard gets it. A new file replaces the old one. The first 30 seconds repeat, and the volume is made equal to the built-in sounds. A file that cannot be played or is almost silent is refused. If a dashboard cannot load the file, the built-in siren rings instead. Never upload a recording of a person who reported.

### Logo

A woman standing safely in an open doorway: shelter, and always free to come and go. It is on the staff sign-in page, in the sidebar, and at the top of the app's private home page, behind the PIN. The files are in `brand/`. Do not put it on the phone's Home screen, the calculator or the browser tab: it would give away the disguise.

### History

Caseworkers confirm before they close a case. A closed case leaves **Cases** and appears under **History**, for the caseworker and for the whole organization. Changing its status there reopens it.

### Graphs and PDF

The admin's Overview has two graphs, reports received and cases per caseworker, and a **Download PDF** button. Both follow the chosen period and hold counts only. Days are counted in Hawassa time; 90 days are shown as weeks.

### Turn off or delete a caseworker

Under **Caseworkers**, both end the person's sign-in at once and send their open cases to the unassigned queue.
- **Turn off** can be undone with Turn on.
- **Delete** cannot be undone. The email, phone, role, languages and password are erased, and the same address can be invited again. Only the name stays, in the history of cases they worked on, so it is always clear who handled a case.

### Settings (admin)

- **System:** platform name and tagline, YouTube tutorial link, police number, AI advisor on or off, voice on or off, when a new case counts as waiting too long, the usual invitation expiry, and whether email and the AI key are set up.
- **One Stop Centers** (its own page in the menu): name, phone, address, map place and a short note for each center, in English and Amharic. The app shows them under Nearest help, and the AI advisor gives them to women who need treatment or counselling.
- **Contacts:** the numbers and Telegram names shown in the app, and who receives emergency SMS.
- **Sidama:** every text of the app in Sidaamu Afoo. Addis AI translates them by itself when the backend starts with a key. Correct them here; a corrected text is never overwritten. Sidama Help questions are under **Questions**.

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

**Expo Go cannot change the icon or send SMS by itself.** There, the name changes only inside the calculator, and an emergency SMS opens the messages app. For both, build an installable Android app:

```bash
npm install -g eas-cli
eas login
eas init
eas env:set --name EXPO_PUBLIC_API_URL --value https://YOUR-API --environment preview --visibility plaintext
eas build --platform android --profile preview   # gives an APK to install
```

Use an **https** address for real use. For a test on your own Wi-Fi, an `http://YOUR-IP:8000` address also works: the build then allows plain http. Change `com.example.calculator` in `mobile/app.json` first.

### An emergency pressed by mistake

After an alert the app offers **I pressed it by mistake**, on the same page and for one hour on the home page. She confirms once. The alarm then stops on every dashboard, and if the SMS went by itself, a second SMS says that it was a mistake.

The case is not deleted. Caseworkers see it with the mark **Pressed by mistake** and either press **Cancel this alert** or take the case and follow it up, because someone else could have made her press the button. Such alerts do not count in the response times.

### Nearest help

The page lists the One Stop Centers with Call and Show the way. The phone works out the distance itself, only if she allowed location at first use, and never sends her place to us. The list is saved for use without internet.

Two centers are there from the start. **Call and confirm both before real use:**

| Center | What is public | Where from |
| --- | --- | --- |
| Adare General Hospital | Main number 046 221 1661. We found no public page that confirms a One Stop Center there | adaregeneralhospital.com |
| Hawassa University Comprehensive Specialized Hospital | It has a One Stop Center. No reliable number was found, so the phone is empty | etd.hu.edu.et, bvgh.org (map place) |

### Automatic emergency SMS (Android)

In the installed app, set-up asks once whether the emergency SMS may go by itself. If she allows it, the app sends her location by SMS as soon as she confirms the emergency, **with or without internet**. With internet the dashboards ring as well. If she refuses, or the network does not take the message, the messages app opens with the text ready. She can change this in the app's Settings.

- **Android 15 and newer** hide the SMS permission from apps that did not come from Google Play. The app then shows the steps: open the app's page in the phone settings, press the three dots (or scroll down), choose **Allow restricted settings**, then Permissions, SMS, **Allow**. It starts to work as soon as she returns. The menu differs a little between phones.
- On a phone with two SIM cards it uses the SIM chosen for SMS, or the main SIM.
- It costs normal SMS airtime and needs phone signal.
- "Sent" means the network took the message for at least one number, not that someone read it.
- The permission can be seen in the phone's settings, and the message may stay in the sent messages. The app says so before she chooses.
- iPhone never allows it. Google Play accepts this permission only after a special request.

### See the app in a browser

`npm run web` in `mobile/` opens it at http://localhost:8081. Recording and reading aloud work there too. **For testing only:** in a browser the PIN and chat are not encrypted, and SMS and the icon change do not work.

### If voice does not work

1. Sign in to the dashboard as the admin, open **Settings** and press **Test Addis AI**. It tries chat, Sidama, reading aloud and speech to text, and says what is wrong, for example a wrong key or too little credit.
2. After changing `.env`, run `docker compose up -d`. `docker compose restart` does not read the new values.
3. All four work but the phone does not: allow the microphone for the app (or Expo Go) in the phone's settings, and check the volume.

### Things to try

1. First launch: language, privacy, PIN, name and icon, location. Then type the PIN on the calculator and press `=`.
2. Type a wrong PIN and press `=`. It is only a sum.
3. Sign in to the dashboard as both caseworkers in two browsers, then press Emergency on the phone. Both sound the alarm until one responds.
4. The guide starts by itself the first time. Press Guide on the home page to see it again: it circles the main buttons one by one. The practice tour is under Settings, Support and contact, See how it works. A video link from the dashboard's Settings appears in the app under Settings, Support and contact.
5. Ask the advisor something unrelated, such as a recipe. It declines.
6. Press Emergency with internet, then I pressed it by mistake: the alarm rings and stops. Then turn off Wi-Fi and mobile data and press Emergency again. The SMS goes by itself (installed app, if allowed) or the messages app opens with the number and place filled in.
7. Leave the app in English and speak Amharic to the advisor. It writes Amharic and answers in Amharic.

**The Police 991 button is real.** Do not press it in a demo.

## 3. Tests

```bash
docker compose exec backend python -m pytest -p no:cacheprovider   # 111 tests, uses its own temporary database
cd mobile && npm test                                              # calculator, PIN, SMS, language and chat logic (Node 22.18+)
cd mobile && npm run typecheck
cd dashboard && npm ci && npm run typecheck && npm run lint && npm run build
```

## Design

- Calm slate-teal and seafoam, light and dark. **Crimson is only for emergencies**, so errors and delete buttons use other colours.
- The calculator is plain grey and follows the phone's own light or dark setting, so it gives no hint of the app behind it.
- Mobile: colours in `lib/theme.tsx`, shared parts in `components/ui.tsx`, menu in `components/nav-bar.tsx`, guide in `components/guide.tsx`, practice tour in `components/tutorial.tsx`. The guide blurs the page on Android 12 and newer; other phones only make it darker.
- Dashboard lists are cut into pages: 12 cases, 10 questions, 10 knowledge base entries and 10 Sidama texts. Coming back from a case returns to the same page of the list. Cases and History each hold the newest 500.
- Dashboard: Profile and Password open inside the dashboard, so emergency alerts keep arriving there. Only a new caseworker sees them as separate pages, before the first case opens.
- Dashboard: white cards on pale mint, with green as the main colour. Icons are plain Phosphor icons in one green, and red still means an emergency only.
- Dashboard: colours, menu and phone layout in `app/globals.css`, page frame in `components/shell.tsx`.

## How it works

**Roles.** The survivor app has no staff link or hidden route. Each staff route checks the role on the server. Everyone works for EECMY-DASSC, so there is no organization page. The `organization_id` check stays on every caseworker query as a second lock, and tests still prove it.

**Invitations.** The only way to get a caseworker account. A link works once. The database keeps only a hash of it, and the secret part sits after `#`, so it does not reach server logs.

**Admin.** No admin route reads a survivor field. Reports are only counted. A test calls every admin list and checks that no survivor data or case code appears.

**Assignment.** A report goes to the active caseworker who was assigned longest ago. A database lock keeps this fair when reports arrive together. With no active caseworker it waits in the Unassigned queue. Turning an account off sends its open cases back there.

**Emergency.** All active caseworkers get the place, time and code, nothing else. The first to press "I am responding" takes the case, and the alarm stops for everyone. Coworkers can still open it. Open alarms live in the database. The dashboard uses a WebSocket and also polls, so an alarm still arrives if the live connection drops.

**PDF font.** Amharic names in the PDF use Noto Sans Ethiopic (`backend/app/data/fonts`, SIL Open Font License, included).

**Map.** A case with a location shows Google's own map page in a frame, so no key is needed. Opening such a case sends the coordinates to Google, without the case code or who asks. Google does not document this kind of link and could stop it; the coordinates and the "Open in Google Maps" button stay either way. To send nothing to Google, remove `<LocationMap>` in `dashboard/app/(staff)/cases/[id]/page.tsx`.

**Encryption.** Report text, name, address, phone, contact note and caseworker notes are Fernet ciphertext in PostgreSQL. PINs and passwords are Argon2 hashes; PINs are also mixed with a secret from `.env`. Coordinates, status and times are stored readable, as the brief's table design requires.

**On the phone.** The PIN hash and one random key are in SecureStore. Chat, contacts, case codes and settings are files encrypted with that key. The app locks when it goes to the background, blocks screenshots, and is left out of Android backups. If she reinstalls on iPhone, old Keychain data is erased.

**AI answers only from the knowledge base.** `services/knowledge.py` puts the checked entries and questions in the prompt with numbers. The model must name the entries it used. `services/advisor.py` then checks every reply in code:
- It names no entry, or one that does not exist: replaced by "I do not have checked information about this".
- It holds a number (article, years, phone) that is not in the entries it named: replaced the same way.
- The question has nothing to do with the app: "I can only help with your safety, your rights, reporting, and how to use this app".
- Comfort without facts is allowed, but not if it mentions a law article or a new number.

The app shows which entries an answer came from. This check cannot catch a wrong claim in words that the model blames on a real entry, so read test conversations before launch. For pgvector later, write another class with the same `retrieve` method; the chat API stays the same. Audio is held in memory only, never on the server's disk. The phone deletes the recording as soon as the transcription call ends, whether it worked or not.

### Languages and Addis AI

| | Chat | Speech to text | Read aloud |
|---|---|---|---|
| Amharic | Direct | Addis AI | Addis AI |
| English | Model answers in Amharic, then translated | Addis AI | The phone's own voice, because Addis AI has no English voice |
| Sidama | Translated to Amharic and back | Addis AI | Addis AI |

Addis AI documents only Amharic and Afaan Oromo as chat languages. Its official SDK supports Sidama translation. If it is ever refused, Sidama chat shows the fallback (report form or call), while Sidama voice and reports still work.

**Spoken language.** Addis AI does not detect a language; it must be told one. So the backend has each recording written down as Amharic, Sidama and English together, then asks the chat model which one makes sense. She sees the result with the other two one tap away, because this can be wrong. The answer, reading aloud and report then use that language, whatever language the buttons are in. Each recording costs three transcriptions and one short chat. Typed text is recognised on the phone: Ethiopic letters are Amharic, common English words are English, anything else is the app's language.

**Voice in the report.** The report form has a small microphone. It uses the same path as the advisor: Addis AI writes the words down, she checks them, and the recording is deleted. Her words are added to what is already in the box.

**Sidama texts.** The app has Amharic and English built in. Sidama comes from the server and is kept on the phone. A missing text, or one in which the machine changed a number, stays Amharic. After you change `mobile/lib/strings.ts`, run `npm run texts` in `mobile/` so the server knows the new texts.

### Choices made where the brief was open

- **Expo SDK 54**, because it is the last SDK with `expo-av` and the one App Store Expo Go supports. `expo-av` is deprecated; move to `expo-audio` when you upgrade.
- **Her own report.** The phone that sent a report keeps a random key for it in its encrypted storage. With that key, after the app's PIN, she can read the report, and change it until the case is Referred or Closed. Its caseworker gets a message about each change. The server stores only a hash of the key. A report sent by an older version has no key: the first time she opens it, its code and the PIN it was sent with give it one. Once a report has a key, a code and PIN show only the status. Every change keeps the earlier words, encrypted, in the history the caseworker sees. Deleting a case in the app removes it from the phone only.
- **Case codes** are `HW-` plus four letters or digits, not only digits: about 920,000 codes instead of 10,000. Five wrong PINs lock a case's lookup for 15 minutes.
- **Case PIN** is the app PIN she has when she sends the report. Changing the app PIN does not change older cases; the app says so.
- **Name and icon** are a fixed list of nine kinds: calculator, camera, scanner, game, music, weather, notes, flashlight and clock. Each kind has its own names and icons. Android cannot rename an app freely while it runs, only switch between built-in entries. The app always opens as a calculator, so someone who opens "Camera" sees a calculator and may ask why. The app tells her this and says that a calculator name is the safest. To change the list, edit `mobile/looks.json`, add the two pictures in `mobile/assets/looks`, list them in `mobile/lib/look-pictures.ts`, and build the app again. On iPhone the Home screen name and icon do not change.
- **Her name is optional** in a report. Address and phone are still needed, so that a caseworker can reach her. The dashboard shows "Not given".
- **Changed Sidama texts:** an update of the server removes the Sidama of app texts whose Amharic changed, and Addis AI translates them again. Sidama Help answers are not touched, so check the ones about writing a report under Questions.
- **Extra columns** beyond the brief support emergency acknowledgement, location accuracy, safe retries, lookup locks, sign-out and "how is it safe to contact you".
- **Case codes are also saved inside the app**, encrypted, so she need not write them down.
- **Easy PINs** such as 123456 are refused, since anyone may type them on a calculator.

## Put it on a server

You need a **VPS** (a server with root access) with Ubuntu 24.04, 4 GB of memory and 40 GB of disk, and a **domain name**. Shared or cPanel hosting cannot run this project.

1. At the domain seller, add a DNS record: type **A**, pointing to the server's IP address. Wait until `nslookup your-domain` shows that address.
2. From your computer: `scp hawassa-safe-platform.zip root@SERVER-IP:/root/`, then `ssh root@SERVER-IP`.
3. On the server:

```bash
apt update && apt install -y unzip curl ufw
curl -fsSL https://get.docker.com | sh
ufw allow OpenSSH && ufw allow 80 && ufw allow 443 && ufw --force enable
unzip hawassa-safe-platform.zip && cd hawassa-safe-platform
python3 scripts/generate_env.py --domain your-domain
nano .env                       # fill in ADDIS_API_KEY
docker compose up --build -d
docker compose exec backend python -m app.cli setup --name "Your name" --email you@example.org
```

The dashboard is then at `https://your-domain` and the backend at `https://your-domain/api`. Demo accounts are off, and only the web ports are open. Build the phone app with `EXPO_PUBLIC_API_URL` set to `https://your-domain/api`.

- **Copy `.env` to a safe place now.** Without it, reports and backups cannot be read.
- **Daily backup:** `(crontab -l 2>/dev/null; echo "0 2 * * * cd /root/hawassa-safe-platform && sh scripts/backup.sh") | crontab -`
- **Bring a backup back:** `docker compose exec -T db sh -c 'pg_restore --clean --if-exists -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < backups/FILE.dump`
- **Update:** send the new ZIP, then `cd /root && unzip -o hawassa-safe-platform.zip && cd hawassa-safe-platform && docker compose up --build -d`. It never replaces `.env` or the database.
- **Not opening?** `docker compose ps` and `docker compose logs caddy backend` show the reason. A certificate error usually means that the DNS record is not ready.

## Before real use

**People must check**
- **Law:** entries were summarised from an English copy of the Criminal Code (Proclamation 414/2004) and not checked by a lawyer or against later amendments. Article 620 covers rape "outside wedlock", and the knowledge base says so.
- **Amharic:** the app text, FAQs, legal summaries and danger words were not written by a native speaker. Have one review all of them.
- **Sidama:** the texts are machine translations. A Sidama speaker must read them under Settings, Sidama, emergency and consent texts first.
- **Hotlines:** 7711 and 991 came from UNFPA and UK government pages. Call them. No confirmed Hawassa-specific number was found, so none is included.
- **One Stop Centers:** call each one, confirm that it helps adult women, and add the direct number and opening hours.
- **Contacts:** replace every DEMO number. The emergency SMS number must be a mobile that someone watches day and night.
- **Tutorial video:** add the YouTube link in Settings. Choose a neutral title and picture, because it can stay in her YouTube history.

**Known limits**
- The alarm works only while a caseworker has the dashboard open with sound on. There is no phone or SMS alert to staff, so agree who watches it at night.
- Location and microphone permission can be seen in phone settings. SMS, calls and Telegram leave traces in those apps, and the app warns about this. The phone's keyboard may learn typed words.
- A disguised app may be refused by Google Play or the App Store. Plan private distribution.
- Addis AI receives chat text and voice. Its pages did not state how long it keeps them, and transcripts can be recovered there for 24 hours. Get a written agreement.
- After a name or icon change, Android's own app list in phone settings still says Calculator, and some phones close the app or move the icon.
- An admin can invite any address or reset a caseworker's password, and so could give themselves access.
- Anyone who gets an unused invitation link can join with it. Prefer short expiry over "no time limit", and cancel links that are not used. Limit and review who is admin.
- Phone users share internet addresses on mobile networks. If real reports are refused as "too many", raise the limits in `backend/app/routers/reports.py`.
- The API must run as one process, because live alerts are held in memory.

**Going live**
- Follow [Put it on a server](#put-it-on-a-server). Use a new, empty server. Choose a domain name that does not reveal the purpose.
- Back up the database (`sh scripts/backup.sh`), copy the backups to another place, and keep `.env` somewhere separate and safe. Without its `FERNET_KEY`, reports cannot be read.
- Have the system security-tested and reviewed by GBV specialists.

## Scope and success

**Out of scope for version 1**
- Live audio streaming. Voice is recorded, sent and turned into text.
- Public staff registration. Accounts come only from invitations.
- pgvector search. Curated entries go straight into the prompt.

**Success measures**, shown on the admin's Overview for the last 30 days
- Median time to answer an emergency
- Emergencies answered within 5 minutes
- Median time until a caseworker first acts on a report
- Cases referred or closed

**Hosting:** local Docker Compose for now. For a server later, follow [Going live](#before-real-use).

## What was and was not tested

Checked on 26 December 2026, on Linux.

**Run and passed**
- All 111 backend tests on a real PostgreSQL 16, including the ones the brief lists.
- Database migration, demo data, dashboard type check, lint and production build.
- The dashboard in Chromium against the live API: the Sidama page, a report without a name, a report she changed in the app, both overviews, the graphs, the PDF, announcements to one and to all, closing and reopening a case, every alarm sound, an uploaded alarm sound and the siren when it cannot be loaded, deleting a caseworker, light and dark, computer and phone width, sign-in, forced password change, live alerts, alarm for every caseworker, responding, inviting, accepting, filling in a profile, settings and contacts.
- The database update, on data made by the first version.
- The generated Android project: 68 name and icon entries, exactly one switched on.
- Mobile logic tests, type check, and Android and iOS JavaScript bundles.
- The Android project contains the SMS permission and the automatic SMS module. The choices around it (sent, not sent, turned off) ran in Chromium with a stand-in for the phone.
- Survivor screens in Chromium against the live API, light and dark, in Amharic and English. A real browser recording was sent and turned into text, and a reply really played and stopped on Exit. Stand-ins replaced Addis AI, SecureStore, files, SMS and screenshot blocking.

- Production mode behind Caddy with https (a local certificate): first admin, sign-in, invitation, live alerts, alarm upload, rate limits by real address, and API pages hidden. Backup and restore ran against a local PostgreSQL.

**Not tested**
- **A real server.** The files for it were checked as described above, but not on a rented server with a real domain and certificate.
- **Automatic SMS on a phone.** The Android code has not been compiled or run. Send a test to your own number before anyone relies on it.
- **Shaking pages on a phone.** The cause was found by reading the code of React Native and repeating its sums, not on a device.
- **Language detection and Sidama quality** with the real Addis AI and real voices.
- **Changing the icon on a phone.** The Android build tools could not be downloaded, so this code has not been compiled. Test it first in your APK.
- **The Google map picture.** Google was not reachable, so a stand-in filled the frame. Open an emergency case once to check it.
- **Sending real email.** Tests use a stand-in mail server.
- **A physical phone or emulator.** SecureStore, GPS, SMS, recording, playback, screenshot blocking, the lock on leaving the app and the installed icon have not run on a device. Test these first.
- **The real Addis AI service.** There was no key or network access. The requests match what its official SDK (0.19.0) sends, and tests use a stand-in. How often the real model follows the source rule is unknown; if it forgets, she gets the "no checked information" answer.
- **The Docker images.** Docker Hub was not reachable, so only the Compose file's syntax was checked. The same commands were run directly instead.
- **The alarm by ear.** The siren code ran without errors; use "Test the alarm sound" on each computer.
- iOS builds, load, screen readers and slow networks.
