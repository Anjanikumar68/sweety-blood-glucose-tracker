# Sweety – Blood Glucose Tracker

Sweety is a full-stack web application where a diabetes patient can sign up, record up to 4 blood glucose readings per day across meal/fasting slots, and review daily, month-to-date, and monthly summary reports.

## Demo Video

- [Watch Screen Recording Demo (Google Drive)](https://drive.google.com/file/d/1MTUmhJYeVfh1aVSpuzv1Vw1966UY3Mup/view?usp=sharing)

## Features

- **Authentication:** User registration (`name`, `email`, `password`) and login with `bcrypt` password hashing and JWT authentication (`Authorization: Bearer <token>`). Logged-in users only see and manage their own readings.
- **Blood Glucose Readings (CRUD + Validation):** Add, view, edit, and delete readings (`date`, `slot`, `value` in mg/dl) across 4 slots:
  - `Morning (fasting)`
  - `After breakfast`
  - `After lunch`
  - `After dinner`
  - Enforces required value, integer range `40–600 mg/dl`, one reading per slot per day, maximum 4 readings per day, and no future dates — with clear inline error messages in both the UI and API.
  - Supports server-side pagination (`?page=1&limit=20` on the API; `10` readings per page in the dashboard UI) and date filtering.
- **Reports:** Given any selected date (e.g. `15 Oct 2026`), displays **highest**, **lowest**, **average (rounded to 1 decimal)**, and **reading count** (with friendly empty states) for:
  - **Daily** (`15 Oct 2026`, including the full list of readings by slot)
  - **Month-to-date** (`1 Oct – 15 Oct 2026`)
  - **Monthly (Previous Month)** (`1 Sep – 30 Sep 2026`)

## Tech Stack

- **Backend:** Node.js (ES Modules), Express 5, PostgreSQL (`pg`), `bcrypt`, `jsonwebtoken`, `cors`, `dotenv`
- **Frontend:** React 19 (Vite), Tailwind CSS v4, React Router
- **Testing:** Jest, Supertest

## Project Structure

```text
.
├── client/                  # React + Vite frontend
│   ├── .env.example
│   └── src/
│       ├── api/             # Centralized fetch client
│       ├── components/      # Navbar, ProtectedRoute, ReadingForm, ReportCard
│       ├── context/         # AuthContext & useAuth hook
│       ├── pages/           # LoginPage, RegisterPage, DashboardPage, ReportsPage
│       └── utils/           # Date formatting & exact form validation helpers
├── server/                  # Express + PostgreSQL REST API
│   ├── .env.example
│   ├── jest.config.js
│   ├── src/
│   │   ├── config/          # env loader & pg Pool configuration
│   │   ├── controllers/     # auth, readings, reports handlers
│   │   ├── db/              # schema.sql, init.js, seed.js
│   │   ├── middleware/      # JWT authenticate & global errorHandler
│   │   ├── routes/          # Express route definitions
│   │   ├── utils/           # Shared validation & date helpers
│   │   ├── app.js           # Express app export (for server & Supertest)
│   │   └── server.js        # HTTP server entry point
│   └── tests/               # Jest + Supertest integration suites
├── .gitignore
└── README.md
```

## Prerequisites

- **Node.js** v20+ (built on Node.js v22)
- **PostgreSQL** 14+ running locally

## Installation

1. **Install backend dependencies:**
   ```bash
   cd server
   npm install
   cd ..
   ```

2. **Install frontend dependencies:**
   ```bash
   cd client
   npm install
   cd ..
   ```

## Environment Variables

Create local `.env` files from the provided examples (never commit `.env` files):

```bash
cp server/.env.example server/.env
cp client/.env.example client/.env
```

### `server/.env.example`
| Variable | Description | Example |
|---|---|---|
| `PORT` | Backend HTTP port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string for development | `postgresql://sweety_user:sweety_dev_pass@localhost:5432/sweety` |
| `TEST_DATABASE_URL` | Isolated PostgreSQL connection string for Jest tests | `postgresql://sweety_user:sweety_dev_pass@localhost:5432/sweety_test` |
| `JWT_SECRET` | Secret key used to sign JWT tokens | `replace_with_a_long_random_secret_key` |
| `JWT_EXPIRES_IN` | Token expiration duration | `7d` |
| `CLIENT_URL` | Allowed CORS origin(s) for the React client | `http://localhost:5173` |

### `client/.env.example`
| Variable | Description | Example |
|---|---|---|
| `VITE_API_URL` | Base URL for backend API requests | `http://localhost:5000/api` |

## Database Setup & Seed Data

1. **Create PostgreSQL user and databases (`sweety` for dev, `sweety_test` for tests):**
   ```bash
   sudo -u postgres psql -c "CREATE USER sweety_user WITH PASSWORD 'sweety_dev_pass';"
   sudo -u postgres psql -c "CREATE DATABASE sweety OWNER sweety_user;"
   sudo -u postgres psql -c "CREATE DATABASE sweety_test OWNER sweety_user;"
   ```
   Make sure `DATABASE_URL` and `TEST_DATABASE_URL` in `server/.env` match these credentials.

2. **Initialize tables and constraints:**
   ```bash
   cd server
   npm run db:init
   NODE_ENV=test npm run db:init
   ```

3. **Seed demo user and sample readings (optional, recommended for quick testing):**
   ```bash
   cd server
   npm run seed
   ```
   This creates an idempotent demo account with sample readings spanning the previous month, month-to-date, and today:
   - **Email:** `demo@sweety.app`
   - **Password:** `DemoPassword123!`

## Running the App

Start the backend and frontend in two separate terminals:

1. **Run Backend API (`http://localhost:5000`):**
   ```bash
   cd server
   npm run dev
   ```

2. **Run Frontend Client (`http://localhost:5173`):**
   ```bash
   cd client
   npm run dev
   ```

Open `http://localhost:5173` in your browser. You can register a new account or click **"Fill seeded demo account"** on the login page.

## Running Tests & Checks

- **Backend automated tests (Jest + Supertest against `TEST_DATABASE_URL`):**
  ```bash
  cd server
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
- `POST /api/auth/register` – Register with `name`, `email`, `password`
- `POST /api/auth/login` – Log in and receive JWT
- `GET /api/auth/me` – Current authenticated user (Bearer token)
- `GET /api/readings` – List user's readings with pagination (`?page=1&limit=20`, max `limit=100`) and optional `?date=YYYY-MM-DD` filter; returns `readings` and `pagination` metadata
- `POST /api/readings` – Create a reading (`date`, `slot`, `value`)
- `PUT /api/readings/:id` – Update an owned reading
- `DELETE /api/readings/:id` – Delete an owned reading
- `GET /api/reports?date=YYYY-MM-DD` – Daily (with slot breakdown), Month-to-date, and Previous Monthly summaries

## Notes

### Assumptions
- **Timezone & Date Handling:** Blood glucose logs are tracked by calendar date (`YYYY-MM-DD`) rather than exact timestamps. In `server/src/config/db.js`, PostgreSQL's `DATE` parser (`OID 1082`) is overridden to return raw `YYYY-MM-DD` strings so JavaScript `Date` timezone conversions never shift readings by a day. Both client and server evaluate "today" using local calendar date strings.
- **Validation Order:** When checking daily limits on `POST`/`PUT`, the API checks the 4-readings-per-day cap before checking per-slot uniqueness so both `"You can add only 4 readings per day."` and `"You already have an <Slot> reading for this date."` remain reachable and clear.
- **Authentication Storage:** JWTs are sent via `Authorization: Bearer <token>` and stored in `localStorage` for clean separation between the Vite client (`5173`) and Express API (`5000`).
- **Database Integrity:** PostgreSQL `CHECK` constraints (`value BETWEEN 40 AND 600`, allowed 4 slots) and `UNIQUE (user_id, reading_date, slot)` act as a database-level safety net alongside API validation.

### What I Would Improve With More Time
- Add an interactive monthly trend chart (e.g., Recharts) on the Reports page alongside summary cards.
- Add React Testing Library unit/integration tests for `ReadingForm` and `ReportsPage`.
- Add a `docker-compose.yml` to spin up PostgreSQL, the API server, and the React frontend with one command.
- Move authentication tokens to HTTP-only cookies with CSRF protection and short-lived refresh tokens for production deployment.
