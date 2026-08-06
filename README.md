# Waygood Study Abroad Platform

MERN backend assignment — universities, programs, recommendations, and application tracking.

**Stack:** Node.js + Express · MongoDB + Mongoose · JWT + bcryptjs · React + Vite · Jest

---

## Prerequisites

Install these before running the project:

| Tool    | Version used | Download |
|---------|-------------|---------|
| Node.js | v24.19.0    | https://nodejs.org |
| npm     | v11.17.0    | comes with Node.js |
| MongoDB | v8.3.7      | https://www.mongodb.com/try/download/community |
| Git     | v2.55.0     | https://git-scm.com/downloads |

After installing MongoDB, make sure it is running as a service on port `27017` before starting the backend.

---

## Setup & Run

```bash
# 1. Install backend deps & seed data
cd waygood/backend
copy .env.example .env
npm install
npm run seed

# 2. Start the backend (port 4000)
npm run dev

# 3. In a new terminal — start the frontend (port 3000)
cd waygood/frontend
npm install
npm run dev
```

Open http://localhost:3000 for the dashboard, or hit http://localhost:4000/api directly.

---

## Test Credentials (after seeding)

| Role      | Email                 | Password      |
|-----------|-----------------------|---------------|
| Student   | aarav@example.com     | Candidate123! |
| Student   | sara@example.com      | Candidate123! |
| Counselor | counselor@example.com | Candidate123! |

---

## Run Tests

```bash
cd backend
npm test
```

32 tests, 4 suites — auth, applications, universities, recommendations. All use an in-memory MongoDB so no local DB needed.

---

## Manual API Testing

Use Postman, curl, or any REST client. Base URL: `http://localhost:4000/api`

### 1. Register & Login

```
POST /api/auth/register
{
  "fullName": "Test User",
  "email": "test@example.com",
  "password": "Password123",
  "targetCountries": ["Canada", "UK"],
  "interestedFields": ["Computer Science"],
  "maxBudgetUsd": 25000,
  "preferredIntake": "September",
  "englishTest": { "exam": "IELTS", "score": 7 }
}

POST /api/auth/login
{ "email": "test@example.com", "password": "Password123" }
```

Copy the `token` from the login response and use it as `Authorization: Bearer <token>` on protected routes.

```
GET /api/auth/me              → your profile
PUT /api/auth/profile         → update preferences
```

---

### 2. Discover Universities & Programs

```
GET /api/universities
GET /api/universities?country=Canada&scholarshipAvailable=true
GET /api/universities?q=Windsor&sortBy=ranking&page=1&limit=5
GET /api/universities/popular          ← cached, check meta.cache: "hit"/"miss"

GET /api/programs
GET /api/programs?country=Canada&degreeLevel=master
GET /api/programs?field=Computer+Science&maxTuition=23000
GET /api/programs?intake=September&sortBy=tuitionAsc
```

---

### 3. Recommendations (auth required)

```
GET /api/recommendations/me
```

Returns top 10 matched programs scored by MongoDB aggregation. Response includes `matchScore` and `scoreBreakdown` per program (country 35 + field 30 + budget 20 + intake 10 + IELTS 5).

---

### 4. Apply to a Program (auth required)

First get a program `_id` from `GET /api/programs`, then:

```
POST /api/applications
{ "programId": "<program_id>", "intake": "September" }
```

Try posting the same request twice — you'll get a `409 Conflict` (duplicate prevention).

---

### 5. Application Status Transitions (auth required)

```
PATCH /api/applications/<id>/status
{ "status": "submitted", "note": "Submitting my SOP" }
```

Valid flow: `draft → submitted → under-review → offer-received → visa-processing → enrolled`  
Any status can go to `rejected`. Try jumping `draft → enrolled` — you'll get a `422` with allowed transitions listed.

```
GET /api/applications              → list your applications
GET /api/applications/<id>         → single application with full timeline
DELETE /api/applications/<id>      → withdraw (only works in draft status)
```

---

### 6. Dashboard & Health

```
GET /api/dashboard/overview    ← aggregated stats, cached
GET /api/health                ← DB status + uptime
```

---

## Environment Variables

Copy `backend/.env.example` to `backend/.env` before starting the server.

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `4000` | Express server port |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/waygood-evaluation` | MongoDB connection string |
| `JWT_SECRET` | — | Secret for signing JWTs — **change this in production** |
| `JWT_EXPIRES_IN` | `1d` | Token expiry |
| `CACHE_TTL_SECONDS` | `300` | How long cached responses are kept (seconds) |
| `NODE_ENV` | `development` | Set to `test` for test runs (disables rate limiting) |

---

## Assumptions & Notes

- **Role visibility** — Students only see their own applications. Counselors see all. Roles are set at registration via the `role` field (`student` / `counselor`).
- **Budget of 0** — Treated as "not specified" and does not earn budget score points in recommendations.
- **IELTS default** — IELTS is the default English test. TOEFL/PTE can be stored in the same `englishTest` field with a different `exam` value.
- **In-memory cache** — Works out of the box with no Redis setup. The interface is Redis-compatible so swapping to ioredis in production requires no controller changes.
- **Rate limiting** — Active in production only (disabled when `NODE_ENV=test` so automated tests are not affected).
- **Counselor creating applications on behalf of students** — Not implemented in this version. Would require a separate `createOnBehalf` endpoint.
- **Duplicate prevention** — Enforced both at the application layer (409 response) and at the database level via a unique compound index on `{ student, program, intake }`.
- **Tests use in-memory MongoDB** — `mongodb-memory-server` spins up an isolated DB per test run. No local MongoDB needed to run tests.

---

## Docker (optional)

```bash
docker-compose up --build
docker-compose exec backend node src/scripts/seed.js
```

Frontend → http://localhost:3000 · API → http://localhost:4000/api

---

## Key Design Decisions

- **Recommendations use MongoDB Aggregation** — scoring runs in the DB pipeline, no N+1 fetches
- **Duplicate applications blocked at DB level** — unique compound index on `{ student, program, intake }` as a safety net beyond the app-layer 409
- **Status transitions validated** — invalid moves return 422 with the list of allowed next states
- **Cache interface is Redis-compatible** — swap the in-memory store for ioredis in production with no controller changes
- **Rate limiting** — 20 req/15min on auth routes, 200 req/15min everywhere else (disabled in test env)
