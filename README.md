# seatlock

An event-ticketing API where the hard part is the one that matters in ticketing: **two people must never buy the same seat**, no matter how many click at once.

Users browse events, hold seats for 10 minutes, then buy them. Holds that run out release their seats on their own, and confirmations are sent from a background worker.

**Stack:** NestJS · TypeScript · PostgreSQL (TypeORM) · Redis · BullMQ · Docker Compose · Jest · Swagger

## Highlights

### No double-booking, proven against real Postgres
Seat holds can use two strategies, picked with the `HOLD_STRATEGY` env var:

- **Pessimistic:** `SELECT … FOR UPDATE` locks the seats in id order, so two requests can't deadlock.
- **Optimistic:** one conditional `UPDATE … WHERE status = 'available'` claims the seats, and whoever loses gets a conflict.

A concurrency test suite fires **50 parallel holds at the last seat**. Exactly one wins, on every run. The naive check-then-act version sold that seat to 10 of the 50 buyers.

### Safe retries
`POST /orders` needs an `Idempotency-Key` header, so a retried request never buys twice. Reusing a key for a different hold is rejected.

### Background work
- A separate **worker** process runs from the same Docker image with a different command.
- Holds expire through a **delayed job**. A periodic **sweep** works through overdue holds in batches, as a safety net in case a job is lost.
- Jobs retry with **backoff**, and failed attempts are logged.
- The worker sends order confirmations and deletes expired refresh tokens every hour.

### Auth & security
- Passwords hashed with **argon2**. Short-lived JWT access tokens plus **rotating refresh tokens**, and logout.
- A global auth guard with opt-in public routes, a **roles guard** (only admins create events), and **owner-scoped reads**: a user can't read another user's order (IDOR protection).
- **Rate limiting** stored in Redis, `helmet`, and CORS settings from env vars.
- One standard format for every error response, and logging of each request's method, route, status and duration.

### Docker
A multi-stage build runs as a non-root user. The runtime image ships only `dist/` and the production dependencies, which took it from **608 MB to 359 MB**. Layers are ordered for the cache, so a rebuild after a one-line change went from **19 s to 3.9 s**.

## API

| Method | Route | Notes |
|---|---|---|
| `POST` | `/auth/signup`, `/auth/login`, `/auth/refresh`, `/auth/logout` | |
| `GET` | `/events`, `/events/:id`, `/events/:id/seats` | cursor pagination |
| `POST` | `/events` | admin only |
| `POST` | `/events/:eventId/holds` | holds seats for 10 minutes |
| `POST` | `/orders` | needs an `Idempotency-Key` header |
| `GET` | `/orders`, `/orders/:id` | your own orders only |

Interactive docs at `/docs` (Swagger).

## Running it

```sh
cp .env.example .env          # fill in DATABASE_PASSWORD and JWT_SECRET
docker compose up -d --build  # api on :3001, plus worker, postgres, redis
pnpm install
pnpm migration:run
```

## Tests

```sh
pnpm test                # unit tests
pnpm test:concurrency    # parallel-request suites against a real Postgres (seatlock_test)
```

## Roadmap

- CI on GitHub Actions (lint, type-check, unit and concurrency tests, Docker build)
- Cloud deploy with CD
- An LLM assistant that books through the API's own functions, under the same authorization checks
