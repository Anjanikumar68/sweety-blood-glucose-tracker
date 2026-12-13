# Sweety – Blood Glucose Tracker

Sweety is a full-stack web application where a diabetes patient can sign up, record up to 4 blood glucose readings per day across meal/fasting slots, and review daily, month-to-date, and monthly summary reports.

## Demo Video

- [Watch Screen Recording Demo (Google Drive)](https://drive.google.com/file/d/1MTUmhJYeVfh1aVSpuzv1Vw1966UY3Mup/view?usp=sharing)

## Features

### Core Features
- **Authentication & Role Support:** User registration (`name`, `email`, `password`, optional `role`: `patient` or `doctor`) and login with `bcrypt` password hashing and JWT authentication (`Authorization: Bearer <token>`). Patients only see and manage their own readings.
- **Blood Glucose Readings (CRUD + Validation):** Add, view, edit, and delete readings (`date`, `slot`, `value` in mg/dl) across 4 slots:
  - `Morning (fasting)`
  - `After breakfast`
  - `After lunch`
  - `After dinner`
  - Enforces required value, integer range `40–600 mg/dl`, one reading per slot per day, maximum 4 readings per day, and no future dates — with clear inline error messages in both the UI and API.
- **Reports:** Given any selected date (e.g. `15 Oct 2026`), displays **highest**, **lowest**, **average (rounded to 1 decimal)**, and **reading count** (with friendly empty states) for:
  - **Daily** (`15 Oct 2026`, including the full list of readings by slot)
  - **Month-to-date** (`1 Oct – 15 Oct 2026`)
  - **Monthly (Previous Month)** (`1 Sep – 30 Sep 2026`)

### Bonus Features Implemented
- **Pagination:** Server-side pagination on `GET /api/readings?page=1&limit=20` (with `10` readings per page and pagination controls in the dashboard UI).
- **Monthly Trend Chart:** Interactive Recharts line chart on the Reports page plotting daily average, highest, and lowest glucose values over Month-to-date or Previous Month.
- **Frontend Tests:** React Testing Library + Vitest suite for `ReadingForm` covering validation rules, slot limits, add flow, and edit mode.
- **Doctor Role:** Doctor accounts (`role: 'doctor'`) can assign patients by email and view reports/charts only for patients assigned to them.
- **Redis Caching:** Report responses are cached per user/date in Redis (`X-Cache: HIT` / `MISS`) and automatically invalidated whenever a patient creates, updates, or deletes a reading.
- **BullMQ Background Job:** Scheduled daily reminder queue & worker (`REMINDER_CRON`) that detects patients with fewer than 4 readings for the day and logs reminders (also runnable on demand via `npm run jobs:reminder`).
- **Docker Compose:** `docker-compose.yml` + `Dockerfile`s to start PostgreSQL, Redis, the Express API server, and the Nginx-served React client.

## Tech Stack

- **Backend:** Node.js (ES Modules), Express 5, PostgreSQL (`pg`), Redis (`ioredis`), BullMQ, `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Frontend:** React 19 (Vite), Tailwind CSS v4, React Router, Recharts
- **Testing:** Jest + Supertest (Backend), Vitest + React Testing Library (Frontend)
- **Containers:** Docker & Docker Compose

## Project Structure

```text
.
├── client/                  # React + Vite frontend
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── nginx.conf
│   ├── vitest.config.js
│   └── src/
│       ├── api/             # Centralized fetch client (auth, readings, reports, doctor)
│       ├── components/      # Navbar, ProtectedRoute, ReadingForm (+ tests), ReportCard, MonthlyTrendChart, ReportSummaryView
│       ├── context/         # AuthContext & useAuth hook
│       ├── pages/           # LoginPage, RegisterPage, DashboardPage, ReportsPage, DoctorDashboardPage
│       ├── test/            # Vitest + jest-dom setup
│       └── utils/           # Date formatting & exact form validation helpers
├── server/                  # Express + PostgreSQL REST API
│   ├── .dockerignore
│   ├── .env.example
│   ├── Dockerfile
│   ├── jest.config.js
│   ├── src/
│   │   ├── config/          # env loader, pg Pool & Redis client
│   │   ├── controllers/     # auth, readings, reports, doctor handlers
│   │   ├── db/              # schema.sql, init.js, seed.js
│   │   ├── jobs/            # BullMQ daily reminder job & queue worker
│   │   ├── middleware/      # JWT authenticate, requireRole & global errorHandler
│   │   ├── routes/          # Express route definitions
│   │   ├── utils/           # Shared validation, date & Redis reportCache helpers
│   │   ├── app.js           # Express app export (for server & Supertest)
│   │   └── server.js        # HTTP server + BullMQ worker entry point
│   └── tests/               # Jest + Supertest integration suites
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Prerequisites

- **Option A (Local Dev):** Node.js v20+ (built on v22), PostgreSQL 14+, Redis 7+
- **Option B (Docker):** Docker & Docker Compose

## Option A: Local Setup & Running

### 1. Install Dependencies
```bash
cd server && npm install && cd ..
cd client && npm install && cd ..
```

### 2. Environment Variables
Create local `.env` files from the provided examples (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

#### `server/.env.example`
| Variable | Description | Example |
|---|---|---|
| `PORT` | Backend HTTP port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string for development | `postgresql://sweety_user:sweety_dev_pass@localhost:5432/sweety` |
| `TEST_DATABASE_URL` | Isolated PostgreSQL connection string for Jest tests | `postgresql://sweety_user:sweety_dev_pass@localhost:5432/sweety_test` |
| `JWT_SECRET` | Secret key used to sign JWT tokens | `replace_with_a_long_random_secret_key` |
| `JWT_EXPIRES_IN` | Token expiration duration | `7d` |
| `CLIENT_URL` | Allowed CORS origin(s) for the React client | `http://localhost:5173` |
| `REDIS_URL` | Redis connection string for caching and BullMQ | `redis://localhost:6379` |
| `REPORT_CACHE_TTL_SECONDS` | Report cache TTL in seconds | `300` |
| `REMINDER_CRON` | Cron expression for BullMQ daily reminder job | `0 20 * * *` |

#### `client/.env.example`
| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Base URL for backend API requests | `http://localhost:5000/api` |

### 3. Database Setup & Seed Data
1. **Create PostgreSQL user and databases (`sweety` for dev, `sweety_test` for tests):**
   ```bash
   sudo -u postgres psql -c "CREATE USER sweety_user WITH PASSWORD 'sweety_dev_pass';"
   sudo -u postgres psql -c "CREATE DATABASE sweety OWNER sweety_user;"
   sudo -u postgres psql -c "CREATE DATABASE sweety_test OWNER sweety_user;"
   ```
   Ensure `DATABASE_URL` and `TEST_DATABASE_URL` in `server/.env` match these credentials.

2. **Initialize tables and constraints:**
   ```bash
   cd server
   npm run db:init
   NODE_ENV=test npm run db:init
   ```

3. **Seed demo patients, demo doctor, assignments, and sample readings:**
   ```bash
   cd server
   npm run seed
   ```
   Seeded demo accounts:
   - **Demo Patient:** `demo@sweety.app` / `DemoPassword123!` (41 readings across previous month, month-to-date, and today)
   - **Second Assigned Patient:** `priya@sweety.app` / `PatientPassword123!`
   - **Demo Doctor:** `doctor@sweety.app` / `DoctorPassword123!` (assigned to both patients)

### 4. Running Locally
Start PostgreSQL and Redis locally, then run backend and frontend in two terminals:

1. **Backend API (`http://localhost:5000`):**
   ```bash
   cd server
   npm run dev
   ```
2. **Frontend Client (`http://localhost:5173`):**
   ```bash
   cd client
   npm run dev
   ```
3. **Run BullMQ Daily Reminder Job On Demand (optional):**
   ```bash
   cd server
   npm run jobs:reminder
   ```

## Option B: Running With Docker Compose

Start PostgreSQL, Redis, the Express API (`http://localhost:5000`), and the React client (`http://localhost:5173`) with one command:

```bash
docker compose up --build
```

On first startup, the server automatically initializes the schema and seeds the demo patient and doctor accounts (`AUTO_SEED=true`). To stop containers:

```bash
docker compose down
```

*(Add `-v` if you also want to reset the PostgreSQL data volume.)*

## Running Tests & Checks

- **Backend tests (Jest + Supertest against `TEST_DATABASE_URL` and `REDIS_URL`):**
  ```bash
  cd server
  npm test
  ```
- **Frontend tests (Vitest + React Testing Library for `ReadingForm`):**
  ```bash
  cd client
  npm test
  ```
- **Frontend lint & production build:**
  ```bash
  cd client
  npm run lint
  npm run build
  ```

## API Endpoints Summary

- `GET /api/health` – Database connectivity health check
- `POST /api/auth/register` – Register with `name`, `email`, `password`, optional `role` (`patient` | `doctor`)
- `POST /api/auth/login` – Log in and receive JWT
- `GET /api/auth/me` – Current authenticated user (Bearer token)
- `GET /api/readings` – List user's readings with pagination (`?page=1&limit=20`, max `limit=100`) and optional `?date=YYYY-MM-DD` filter; returns `readings` and `pagination` metadata
- `POST /api/readings` – Create a reading (`date`, `slot`, `value`); invalidates user report cache
- `PUT /api/readings/:id` – Update an owned reading; invalidates user report cache
- `DELETE /api/readings/:id` – Delete an owned reading; invalidates user report cache
- `GET /api/reports?date=YYYY-MM-DD` – Daily (with slot breakdown), Month-to-date, Previous Monthly summaries, and chart trend series (`X-Cache: HIT` / `MISS`)
- `GET /api/doctor/patients` – List patients assigned to the authenticated doctor
- `POST /api/doctor/patients` – Assign an existing patient account to the authenticated doctor by `email`
- `GET /api/doctor/patients/:patientId/reports?date=YYYY-MM-DD` – View glucose reports for an assigned patient (`403` if unassigned)

## Notes

### Assumptions
- **Timezone & Date Handling:** Blood glucose logs are tracked by calendar date (`YYYY-MM-DD`) rather than exact timestamps. In `server/src/config/db.js`, PostgreSQL's `DATE` parser (`OID 1082`) is overridden to return raw `YYYY-MM-DD` strings so JavaScript `Date` timezone conversions never shift readings by a day. Both client and server evaluate "today" using local calendar date strings.
- **Validation Order:** When checking daily limits on `POST`/`PUT`, the API checks the 4-readings-per-day cap before checking per-slot uniqueness so both `"You can add only 4 readings per day."` and `"You already have an <Slot> reading for this date."` remain reachable and clear.
- **Cache Invalidation Scope:** Because updating or adding a reading on date `D` can affect Daily (`D`), Month-to-date (any date `>= D` in the same month), and Previous Monthly reports (the following month), mutations clear all cached report keys for that specific `user_id` via non-blocking Redis `SCAN`. If Redis is not configured (`REDIS_URL` empty) or unavailable, the API gracefully falls back to PostgreSQL.
- **Authentication Storage:** JWTs are sent via `Authorization: Bearer <token>` and stored in `localStorage` for clean separation between the Vite client (`5173`) and Express API (`5000`).
- **Docker Port Isolation:** In `docker-compose.yml`, `postgres` and `redis` communicate on Docker's internal bridge network without binding host ports `5432`/`6379` so `docker compose up` does not collide with locally running PostgreSQL or Redis services.

### What I Would Improve With More Time
- Move JWTs to HTTP-only cookies with CSRF protection and short-lived refresh tokens for production hardening.
- Add API rate limiting (`express-rate-limit`) on auth endpoints and CI workflows (GitHub Actions) running server + client tests on every push.
- Extend the BullMQ reminder worker to deliver email/push notifications via an SMTP/transactional email provider instead of logging reminders.
- Add React Testing Library integration tests for `ReportsPage` and `DoctorDashboardPage` alongside `ReadingForm`.
