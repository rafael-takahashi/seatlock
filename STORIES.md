# Stories

One entry per milestone: problem → what went wrong → how you fixed it → number.
Keep each to 3–5 lines. These are your interview answers.

## M1 — Docker

Problem: the first single-stage image was 608 MB and shipped the whole build toolchain (TypeScript, Jest, ESLint, dev deps, `src/`).
What broke: `COPY . .` ran before `pnpm install`, so any one-line source change invalidated the install layer and reinstalled every dependency, which would take about 19s at the internet speed
Fix: copy `package.json` + lockfile first so the install layer stays cached; split into 3 stages (builder → prod-only deps → runtime) so the runtime image has only `dist/` + production `node_modules`, no pnpm, running as non-root `node` (608 → 395 MB). Then found TypeScript + ts-node still in prod deps — TypeORM's optional ts-node peer survived `--prod` and `prune` — and dropped it with a `.pnpmfile.cjs` `readPackage` hook (395 → 359 MB).
Number: image 608 MB → 359 MB (−41%); rebuild after a one-line change 19s → 3.9s

## M3 — Concurrency

Problem: `POST /events/:id/holds` must never sell the last seat twice when many people click at once.
What broke: the naive check-then-act sold the same last seat to 10 of 50 parallel buyers, on every run.
Fix: lock seats with `SELECT … FOR UPDATE` in id order (pessimistic) or claim them with a single `UPDATE … WHERE status = 'available'` (optimistic), switchable by flag and proven by a concurrency suite on real Postgres; `POST /orders` takes an `Idempotency-Key` so a retry never buys twice.
Number: double-bookings 10/50 → exactly 1 winner of 50, every run.
