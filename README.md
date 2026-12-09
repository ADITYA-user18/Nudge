# Nudge — Personal Reminder & Smart Follow-Up Application

Nudge is an offline-first, single-user personal reminder and smart follow-up application built with **Expo React Native** (TypeScript, Expo Router, NativeWind, Reanimated, Expo SQLite, Expo Notifications) and a **FastAPI + PostgreSQL** backend.

---

## Architecture

```text
NudgeUp/
├── mobile/                  # Expo React Native app (SDK 58)
│   ├── src/
│   │   ├── app/             # Expo Router screens ((tabs), create, quick-add, reminder/[id], login)
│   │   ├── components/      # Reusable UI (ui/), ReminderCard, RecurrenceSelector, FAB
│   │   ├── constants/       # App constants, priorities, categories, notification channels
│   │   ├── hooks/           # useReminderActions
│   │   ├── services/
│   │   │   ├── api/         # Fetch client, SecureStore JWT, authService
│   │   │   ├── database/    # Expo SQLite schema & reminderRepository
│   │   │   ├── notifications/ # Local scheduling engine, channels, actions, reconciliation
│   │   │   └── synchronization/ # Offline queue sync & NetInfo auto-sync
│   │   ├── store/           # Zustand stores (reminders, settings)
│   │   ├── theme/           # Light & Dark theme tokens + ThemeProvider
│   │   ├── types/           # Strict TypeScript domain models
│   │   └── utils/           # Deterministic NLP parser, recurrence engine, haptics
│   ├── app.json
│   └── eas.json
├── backend/                 # FastAPI + SQLAlchemy 2 + Alembic + PostgreSQL
│   ├── app/
│   │   ├── api/routes/      # auth, reminders, schedules, notifications, devices, sync, health
│   │   ├── core/            # config, security (bcrypt + JWT), database
│   │   ├── models/          # users, reminders, reminder_schedules, notification_logs, device_tokens, reminder_history
│   │   ├── schemas/         # Pydantic v2 request/response schemas
│   │   ├── services/        # Business logic & Expo Push Service
│   │   └── workers/         # Background push worker (app.workers.push_worker)
│   ├── migrations/          # Alembic database migrations
│   ├── tests/               # Pytest API & worker tests
│   └── Dockerfile
└── render.yaml              # Render Blueprint (Web Service, PostgreSQL, Push Worker)
```

---

## Local Development

### 1. Backend (FastAPI)

```bash
cd backend
python -m venv .venv
# Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
cp .env.example .env
# Update .env with your DATABASE_URL, JWT_SECRET_KEY, and SINGLE_USER_PASSWORD
alembic upgrade head
uvicorn app.main:app --reload --port 8000
```

API docs are available at `http://localhost:8000/docs`.

### 2. Mobile (Expo)

```bash
cd mobile
npm install
cp .env.example .env
npx expo start
```

> **Note:** Local scheduled notifications, SQLite persistence, and SecureStore require a development build (`npx expo run:android` / `npx expo run:ios` or EAS Development Build) for full native OS behavior.

---

## Running Automated Tests

### Mobile Tests & Typecheck
```bash
cd mobile
npm run typecheck
npm test
```

### Backend Tests
```bash
cd backend
pytest -v
```

---

## API Endpoints (`/api/v1`)

- `GET /health` — Database & service health check
- `POST /auth/login` — Single-user login (rate-limited, returns JWT)
- `GET /auth/me` — Current authenticated user
- `POST /reminders`, `GET /reminders`, `GET /reminders/{id}`, `PUT /reminders/{id}`, `PATCH /reminders/{id}/status`, `DELETE /reminders/{id}`
- `POST /reminders/{id}/complete`, `POST /reminders/{id}/snooze`, `POST /reminders/{id}/pause`, `POST /reminders/{id}/resume`
- `POST /reminders/{id}/schedule`, `GET /reminders/{id}/schedule`, `PUT /reminders/{id}/schedule`
- `POST /devices/register`, `DELETE /devices/{id}`
- `GET /notifications/history`
- `POST /sync` — Bi-directional offline sync with conflict detection

---

## Production Deployment

### Backend on Render
1. Connect this repository to Render using `render.yaml` (Blueprint).
2. Set `SINGLE_USER_PASSWORD` and `EXPO_ACCESS_TOKEN` in the Render dashboard.
3. Render automatically builds `backend/Dockerfile`, runs `alembic upgrade head`, and starts Uvicorn + the `nudge-push-worker` background worker.

### Mobile on Expo EAS
```bash
cd mobile
# Development / Testing APK
eas build --platform android --profile preview
# Production AAB (Google Play)
eas build --platform android --profile production
# Production iOS
eas build --platform ios --profile production
```

---

## Troubleshooting

- **Notifications not firing on Android when app is swiped away:** Ensure battery optimization is disabled for Nudge in Android Settings and notification channels (`Important Reminders`, `Regular Reminders`, `Follow-up Notifications`) are enabled. Force-stopped Android apps cannot receive local alarms until reopened.
- **Sync fails on Android Emulator:** Use `http://10.0.2.2:8000` as the Backend API URL in Settings -> Cloud Sync Account when testing against a local backend.
