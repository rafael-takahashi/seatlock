# Stories

One entry per milestone: problem → what went wrong → how you fixed it → number.
Keep each to 3–5 lines. These are your interview answers.

## M1 — Docker

Problem: the first single-stage image was 608 MB and shipped the whole build toolchain (TypeScript, Jest, ESLint, dev deps, `src/`).
What broke: `COPY . .` ran before `pnpm install`, so any one-line source change invalidated the install layer and reinstalled every dependency, which would take about 19s at the internet speed
Fix: copy `package.json` + lockfile first so the install layer stays cached; split into 3 stages (builder → prod-only deps → runtime) so the runtime image has only `dist/` + production `node_modules`, no pnpm, running as non-root `node`.
Number: image 608 MB → 359 MB (−41%); rebuild after a one-line change 19s → 3.9s
