# Care-AI: Assisted Consultation

An AI pre-consultation intake app. Before an appointment, a **patient** chats with an AI assistant that takes a structured medical history. The **doctor** then sees the transcript, an AI summary, and a structured patient profile, and can add their own notes.

The app works in **English, Spanish and French**. Use the language toggle in the app.

---

## Quick start (about 10 minutes)

You need these installed:

| Tool | Version | Check with |
|------|---------|------------|
| [Node.js](https://nodejs.org) | 18 or newer | `node -v` |
| [PostgreSQL](https://www.postgresql.org/download/) | 14 or newer | `psql --version` |
| A Google AI Studio API key | free tier works | [get one here](https://aistudio.google.com/apikey) |

> On a Mac, the easiest way to get PostgreSQL is `brew install postgresql@16 && brew services start postgresql@16`.

### 1. Get the code and install dependencies

```bash
git clone https://github.com/Moad-S/Assisted-Consultation.git
```

```bash
cd Assisted-Consultation
```

```bash
npm install && npm --prefix server install && npm --prefix client install
```

### 2. Create the database

```bash
createdb care_ai_db
```

```bash
psql care_ai_db -f server/init.sql
```

This creates the `care_ai` schema and all its tables. You can run it again safely.

### 3. Add your settings

```bash
cp server/.env.example server/.env
```

Open `server/.env` and set these three values:

| Variable | What to put |
|----------|-------------|
| `DATABASE_URL` | Your Postgres connection string. With a Homebrew install it's usually `postgres://localhost:5432/care_ai_db`. With a password, use `postgres://USER:PASSWORD@localhost:5432/care_ai_db`. |
| `JWT_SECRET` | Any long random string. Generate one with `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"` |
| `GOOGLE_API_KEY` | Your key from Google AI Studio |

Leave everything else as it is.

### 4. Run it

```bash
npm run dev
```

This starts both parts of the app:

- **App:** http://localhost:5173 (opens in your browser automatically)
- **API:** http://localhost:5001

### 5. Try it out

1. Go to **Sign up** and create a **Patient** account. Start a chat and answer the AI's questions until the interview ends.
2. Log out. Sign up again with a different email as a **Doctor**.
3. As the doctor, open the patient. You'll see the transcript, the AI summary and the extracted profile. Add a note and the profile updates.

---

## How it works

```
Patient ──chat──▶ AI intake (Gemini) ──interview ends──▶ background summary + profile extraction
                                                                    │
Doctor ◀── transcript, summary, profile ◀───────────────────────────┘
   └──writes notes──▶ AI merges diagnoses / meds / allergies into the profile
```

- **Patient side:** the AI asks about the chief concern, history of present illness, red flags, medications, allergies, and social and family history.
- **Doctor side:** a list of patients with finished sessions, with the transcript, summary, clinical notes and a structured profile for each.
- **Auth:** email and password with JWT. Each account is either `patient` or `doctor`.

## Tech stack

| Part | Technology |
|------|------------|
| Frontend | React 19, Vite, React Router, Tailwind CSS, i18next (EN/ES/FR) |
| Backend | Node.js, Express 4 |
| Database | PostgreSQL (schema `care_ai`) |
| AI | Google Gemini (model set by `GEMINI_MODEL`) |
| Auth | JWT + bcrypt |

---

## Commands

Run these from the project root.

| Command | What it does |
|---------|--------------|
| `npm run dev` | Starts the API and the client together, with hot reload |
| `npm run dev-server` | Starts only the API (nodemon) |
| `npm run dev-client` | Starts only the client (Vite) |
| `npm run build` | Builds the client into `client/dist` |
| `npm start` | Starts only the API, without reload |

**Run it all on one port (production-style):**

```bash
npm run build && node server/serve.js
```

This serves the built app and the API together at http://localhost:5001.

---

## Configuration reference (`server/.env`)

| Variable | Required | Default | Purpose |
|----------|----------|---------|---------|
| `DATABASE_URL` | yes | none | PostgreSQL connection string |
| `JWT_SECRET` | yes | insecure dev value | Signs login tokens |
| `GOOGLE_API_KEY` | yes | none | Gemini API key |
| `PORT` | no | `5000` | API port. Keep it at `5001`, because the client proxies `/api` to that port. |
| `GEMINI_MODEL` | no | `gemini-3.5-flash-lite` | Gemini model used for chat, summaries and extraction |
| `GEMINI_SYSTEM_PROMPT` | no | built-in | Overrides the intake interview prompt |
| `GEMINI_SUMMARY_PROMPT` | no | built-in | Overrides the session summary prompt |
| `GEMINI_PROFILE_PROMPT` | no | built-in | Overrides the profile extraction prompt |
| `GEMINI_NOTE_PROFILE_EXTRACT_PROMPT` | no | built-in | Overrides the extraction from doctor notes |

> `server/.env` holds secrets and is gitignored. Never commit it.

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| `createdb: command not found` | PostgreSQL isn't on your PATH. On a Mac with Homebrew, run `brew link postgresql@16 --force`. |
| `database "care_ai_db" does not exist` | Run step 2 again. |
| `relation "care_ai.users" does not exist` | You skipped `psql care_ai_db -f server/init.sql`. |
| `column "language" does not exist` | Your database is from an older version. Run `psql care_ai_db -f server/init.sql` again; it keeps your data. |
| Login or signup fails with a server error | Open http://localhost:5001/api/health/db. If it doesn't say `"ok": true`, `DATABASE_URL` is wrong. |
| `EADDRINUSE: 5001` or `5173` | Another process is using the port. Stop it with `lsof -ti :5001 \| xargs kill`. |
| The AI doesn't reply | Check `GOOGLE_API_KEY`, and check that `GEMINI_MODEL` is still offered in [AI Studio](https://aistudio.google.com). |

---

## Project structure

```
├── client/                 React app (Vite)
│   └── src/
│       ├── index.css       Design tokens (colours, type) and base styles
│       ├── pages/          Home, Login, Signup, PatientHome, DoctorHome
│       ├── components/     Shared UI, plus patient/ and doctor/ screens
│       ├── hooks/          Data loading, date formatting, media queries
│       ├── i18n/           en.json, es.json, fr.json translations
│       └── auth.js         Token helpers
│
├── server/                 Express API
│   ├── routes/             auth, patient, doctor, ai endpoints
│   ├── ai/summarizer.js    Background summary and profile extraction
│   ├── middleware/authz.js JWT and role checks
│   ├── init.sql            Database schema (run once)
│   ├── .env.example        Settings template
│   ├── index.js            API entry point (dev)
│   └── serve.js            API and built client on one port
│
└── package.json            Root scripts that run both halves
```

---

## Before using real patient data

This is a prototype. It is **not** ready for real patient information until you:

- Serve it over HTTPS
- Move tokens from `localStorage` to `httpOnly` cookies
- Add rate limiting, input validation (e.g. `zod`) and `helmet`
- Restrict CORS to known origins
- Add tests and proper database migrations
- Review all personal data handling against HIPAA, GDPR or your local rules

## License

See [LICENSE.txt](LICENSE.txt).
