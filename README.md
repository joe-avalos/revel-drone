# Revel · Drone Operator Console

Single-operator React console for supervising one autonomous delivery drone.
A planned route mixes pickups (restaurants) and deliveries (residential
addresses); the operator confirms or rejects what happens at each stop.

## Quick start

```bash
npm install
npx playwright install chromium
npm run dev    # opens http://localhost:5173
```

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Vite dev server with hot reload |
| `npm run build` | Type-check and production build |
| `npm test` | Vitest watch mode (unit + component + integration) |
| `npm run test:run` | Vitest one-shot (CI) |
| `npm run test:e2e` | Playwright headless |
| `npm run test:e2e:ui` | Playwright UI mode for debugging |
| `npm run test:all` | Vitest + Playwright sequentially |

## Architecture

- `src/domain/` — pure TS: state machine, cascade, route planner. Reusable on a future server.
- `src/api/` — only place that knows about transport. `routeApi.mock.ts` today; HTTP impl swap in v2.
- `src/simulation/` — drone-position ticker driven by an injectable `Clock`. Throwaway when the backend streams real telemetry.
- `src/store/` — Zustand store; calls API, never mutates state directly.
- `src/components/`, `src/pages/` — React UI.
- `e2e/` — Playwright scenarios with deterministic `TestClock`.

## Design + Implementation docs

- Design spec: `docs/superpowers/specs/2026-04-19-drone-delivery-operator-console-design.md`
- Implementation plan: `docs/superpowers/plans/2026-04-19-drone-delivery-operator-console.md`
