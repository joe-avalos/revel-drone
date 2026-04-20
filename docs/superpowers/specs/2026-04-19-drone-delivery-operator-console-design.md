# Drone Delivery Operator Console — Design

**Date:** 2026-04-19
**Status:** Approved for implementation planning
**Owner:** joe-avalos

## Problem

A professional drone-delivery operator needs a remote console for supervising one autonomous drone executing a delivery run. A run combines multiple pickups (restaurants) and multiple deliveries (residential addresses). The operator's job is to monitor the drone's progress, confirm or reject what happens at each stop, and handle exceptions when they arise.

The interface must:

- Show the operator a clear view of where the drone is going next.
- Let the operator confirm arrivals and departures at every pickup and delivery.
- Let the operator record whether each pickup or delivery succeeded.
- Handle exceptions cleanly: skipped pickups, deferred deliveries, failed deliveries.

## Usage Model

**Remote ground-station pilot.** The operator sits at a desktop workstation; the drone flies autonomously through a planned route. "Arrived" and "Departed" refer to the drone reaching and leaving each stop, not the operator. The console is built for one operator supervising one active run.

## Stack

- **Framework:** React 18 + TypeScript
- **Build:** Vite
- **State:** Zustand
- **Map:** Leaflet + OpenStreetMap tiles (no API key required)
- **Styling:** Plain CSS modules — no component library, so the console aesthetic stays distinctive
- **Unit / component / integration tests:** Vitest + React Testing Library
- **End-to-end tests:** Playwright (Chromium)

No backend in v1. The architecture is explicitly designed so that a Node/Express backend can be introduced later as a single drop-in replacement of the API layer.

## Architecture

```
src/
  api/                     # data access — the only place transport lives
    routeApi.ts                # interface: getRoute, reportOutcome, deferDelivery, onTelemetry
    routeApi.mock.ts           # v1: in-memory + localStorage persistence
    routeApi.http.ts           # v2 (future): fetch + SSE against Express
    index.ts                   # picks impl via VITE_API_MODE env var ('mock' | 'http'; default 'mock')
  domain/                  # pure types + pure logic, no React, no I/O
    types.ts                   # Route, Stop, Order, Outcome, Status, LatLng
    routePlanner.ts            # greedy nearest-neighbor with precedence
    routeMachine.ts            # state transitions
    cascade.ts                 # pickup-fail → cancel dependent deliveries
  store/                   # Zustand store; calls api/, holds UI state
    useRouteStore.ts
  simulation/              # client-side drone-motion ticker (deletable)
    tick.ts
    clock.ts                   # injectable Clock interface
  components/              # presentational where possible
    MapView.tsx
    DroneMarker.tsx
    StopMarker.tsx
    StopList.tsx
    StopRow.tsx
    ActionCard.tsx
    PhotoVerificationModal.tsx
    RouteHeader.tsx
  pages/
    OperatorConsole.tsx
  test/
    fixtures/                  # named fixture routes for unit + E2E
      sf-mission-2x5.ts
    helpers/
  styles/
    theme.css                  # dark console palette, typography
```

### Boundaries and reasons

- **`api/` is the only boundary that knows about transport.** Today it's a mock; tomorrow it's HTTP. Nothing else in the app calls `fetch` or reads JSON files. Swapping mock for real backend is a single-file change.
- **`domain/` is pure TypeScript with no React and no I/O.** When the Express backend is built, `domain/` is imported directly on the server so the cascade rules and route planner produce identical results client-side and server-side.
- **`simulation/` is throwaway.** When the backend streams real telemetry over SSE, the `simulation/` module is deleted and the store subscribes to `api.onTelemetry()` instead.
- **The store never mutates state directly.** Every mutation goes through `api/`, even in mock mode, so the mock-mode and HTTP-mode code paths are identical. This prevents "we were cheating" bugs from surfacing only after the backend lands.

## Data Model

```ts
type OrderId = string;
type StopId = string;
type RouteId = string;

interface LatLng { lat: number; lng: number; }

interface Order {
  id: OrderId;
  restaurantId: string;
  dropoff: LatLng & { address: string; customerName: string };
  items: { name: string; qty: number }[];
}

type StopStatus =
  | 'queued'      // not yet started
  | 'enroute'     // drone is flying toward it
  | 'arrived'     // drone at location, awaiting operator outcome
  | 'departed'    // outcome recorded, drone leaving
  | 'failed'      // terminal: pickup or delivery failed
  | 'skipped'     // terminal: operator skipped (pickups only — deliveries defer instead)
  | 'canceled';   // terminal: cascade from a failed/skipped pickup

type Outcome =
  | { kind: 'success'; proofPhotoUrl?: string }   // photo populated for deliveries
  | { kind: 'failed'; reason: string; detail?: string };

interface PickupStop {
  id: StopId;
  kind: 'pickup';
  restaurantId: string;
  restaurantName: string;
  coords: LatLng;
  orderIds: OrderId[];                             // orders this pickup loads
  status: StopStatus;
  outcome?: Outcome;
  timestamps: Partial<Record<StopStatus, number>>;
}

interface DeliveryStop {
  id: StopId;
  kind: 'delivery';
  orderId: OrderId;
  coords: LatLng;
  status: StopStatus;
  outcome?: Outcome;
  arrivalPhotoUrl?: string;                        // populated on enroute → arrived; shown in PhotoVerificationModal
  deferCount: number;                              // increments each time operator defers
  timestamps: Partial<Record<StopStatus, number>>;
}

type Stop = PickupStop | DeliveryStop;

interface Route {
  id: RouteId;
  operatorId: string;
  drone: { id: string; depotCoords: LatLng; speedMps: number; batteryPct?: number };
  orders: Order[];
  stops: Stop[];                                   // ordered by routePlanner; defer rearranges
  currentStopIndex: number;
  status: 'active' | 'completed' | 'aborted';
}
```

`drone.speedMps` defaults to `15` (a sensible cruise speed for a delivery drone) in v1 fixtures. The simulation uses it to interpolate position; backend telemetry will override it later.

### Sample fixture

`test/fixtures/sf-mission-2x5.ts` — 2 restaurants and 5 deliveries in San Francisco's Mission District. Coordinates are real OSM-resolvable addresses for the demo. The fixture is the canonical route loaded at app start in v1 and the input for E2E scenario 1. Picking a different city for the demo is a one-file edit. Each delivery in the fixture also defines an `arrivalPhotoUrl` (a static sample image URL) that the mock API attaches to the stop on `enroute → arrived`.

## Route Planning

`domain/routePlanner.ts` exports a single pure function:

```ts
planRoute(depot: LatLng, orders: Order[]): Stop[]
```

**Algorithm:** greedy nearest-neighbor with pickup-before-delivery precedence.

1. Compute haversine distances between depot and every restaurant + delivery address.
2. Starting from the drone depot, repeatedly pick the nearest *legal* stop:
   - A pickup is always legal.
   - A delivery is legal only if its order's pickup has already been placed in the route.
3. Continue until all stops are placed.
4. Return the ordered `Stop[]` with `status: 'queued'` and `currentStopIndex: 0` set by the caller.

This is not literally BFS; it is the simple "minimize next-leg distance" heuristic that produces routes that flow in a sensible direction. Adequate for routes of ~10 stops; deterministic; trivially unit-tested. A more sophisticated solver (2-opt, OR-Tools) can replace the implementation later behind the same function signature.

## State Machine

```
   queued ──► enroute ──► arrived ──► departed
                  │           │           │
                  │           ├──► failed (terminal)
                  │           │
                  │           └──► (delivery only) defer →
                  │                    requeued to end of route
                  │
                  └─────► skipped  (pickup only — operator action)
                  └─────► canceled (delivery only — cascade from pickup)
```

### Transition rules (enforced in `domain/routeMachine.ts`)

- `queued → enroute`: when the previous stop reaches a terminal state (`departed | failed | skipped | canceled`). On route start, the first stop enters `enroute` immediately.
- `enroute → arrived`: simulation ticker (or backend telemetry) detects drone within ~15m of the stop coordinates. E2E tests force this transition via `window.__droneTest.forceArrival()`.
- `arrived → departed`: operator confirms success. Deliveries require photo acknowledgement before this is allowed.
- `arrived → failed`: operator reports failure with a reason (and optional detail).
- `arrived → skipped` (pickup only): operator can mark a pickup as skipped. Treated identically to `failed` for cascade purposes; both fire the cascade.
- `arrived → defer` (delivery only): not a status transition — see "Defer flow" below.
- `queued → canceled` and `enroute → canceled`: only triggered by cascade, never by direct operator action. Cascade does not affect deliveries already in a terminal state (which cannot occur in normal sequencing, but the guard is explicit).

Any other transition is illegal and `routeMachine.transition()` throws.

### Cascade rules (enforced in `domain/cascade.ts`)

When a pickup transitions to `failed` or `skipped`:

1. Find every `DeliveryStop` whose `orderId` is in the pickup's `orderIds`.
2. For each such delivery currently in `queued` or `enroute`, set `status: 'canceled'`.
3. Deliveries already in a terminal state are not touched (cannot happen given route ordering, but the guard is explicit).

Cascade does not fire for individual delivery failures — those are isolated.

### Defer flow (delivery stops only)

Operator-initiated. Implemented in `routeMachine.deferDelivery(route, stopId)`:

1. Precondition: the stop must be the current stop (`stops[currentStopIndex].id === stopId`) and in `arrived`. Defer is never allowed on any other stop. (This is a natural consequence of sequential routing — only the current stop can ever reach `arrived` — but `routeMachine` enforces it explicitly and throws otherwise.)
2. Splice the stop out of its current position.
3. Reset its status to `queued`. Clear its `outcome` and `arrivalPhotoUrl`.
4. Append it to the end of `route.stops`.
5. Increment `stop.deferCount`.
6. `currentStopIndex` is unchanged in number; it now naturally points at what was the *next* stop, which becomes the new current stop. Example: `stops = [A, B, C, D]`, `currentStopIndex = 1` (B is current), defer B → `stops = [A, C, D, B]`, `currentStopIndex = 1` (C is now current).

The UI surfaces a "Deferred 1×" badge on stops with `deferCount > 0` so the operator knows when they're revisiting. There is no hard cap on defer count; the operator is trusted to eventually mark a delivery `failed` if it cannot be completed.

### Route completion

A route's `status` becomes `completed` when every stop is in a terminal state: `departed | failed | skipped | canceled`. `queued` and `enroute` block completion. Deferred deliveries reset to `queued` and so prevent completion until they are eventually resolved (either succeeded or marked `failed`).

## Action and Telemetry Flow

Every operator interaction follows the same path:

```
UI onClick → store.action(stopId, payload)
          → api.reportOutcome(stopId, outcome)        // or api.deferDelivery(stopId)
              ├── mock: routeMachine.transition() + cascade.apply(); persist to localStorage; resolve
              └── http (later): POST /routes/:id/stops/:stopId/outcome; server applies same logic
          → store applies returned Route to local state
          → simulation reacts (if previous stop terminal, drone heads to next)
          → UI re-renders
```

**Telemetry path (drone position):**

- v1 — `simulation/tick.ts` runs on `Clock.setInterval(100ms)`. It interpolates drone position between current stop and next stop based on `route.drone.speedMps`. Position is written to the store. When the drone reaches within ~15m of the next stop, the simulation triggers the `enroute → arrived` transition through the API layer.
- v2 — Backend streams telemetry over SSE. Store subscribes to `api.onTelemetry(routeId, cb)`. The `simulation/` module is deleted; nothing else changes.

## UI Layout

**Layout: map-dominant with right rail.**

```
┌────────────────────────────────────────────────────────────┐
│  Route header: route id · drone id · battery · ETA · status│
├──────────────────────────────────────┬─────────────────────┤
│                                      │                     │
│                                      │   Stop list         │
│                                      │   (scrollable)      │
│              MAP                     │                     │
│   (drone marker, stop markers,       │                     │
│    planned-path polyline)            ├─────────────────────┤
│                                      │                     │
│                                      │   Action card       │
│                                      │   (current stop:    │
│                                      │   info + buttons)   │
└──────────────────────────────────────┴─────────────────────┘
```

- The map is the primary surface — it shows the drone, all stops as markers, and the planned-path polyline.
- The right rail stacks the **stop list** above the **action card** for the current stop.
- Photo verification appears as a **modal** when a delivery transitions to `arrived`. It does not occupy a permanent region. The modal shows the proof photo and a checkbox the operator must tick before the "Confirm Success" button enables. "Report Failure" is always enabled inside the modal.
- Visual aesthetic: dark console — deep neutral surfaces, single teal/cyan accent color, monospace for numeric telemetry, sans-serif elsewhere.

### Component responsibilities

| Component | Job | Depends on |
|---|---|---|
| `OperatorConsole` | Page-level layout; mounts subscriptions | store, all components below |
| `RouteHeader` | Renders route + drone metadata | store (route summary) |
| `MapView` | Leaflet map; renders markers and polyline | store (stops, drone position) |
| `DroneMarker` | Animated drone icon at given position | position prop |
| `StopMarker` | Static marker per stop with status-based color | stop prop |
| `StopList` | Scrollable list of `StopRow` | store (stops, currentStopIndex) |
| `StopRow` | One row: kind, name/address, status badge, deferred badge | stop prop |
| `ActionCard` | Buttons appropriate to current stop's kind × status | store (current stop), action dispatchers |
| `PhotoVerificationModal` | Photo + ack checkbox + Success/Failure buttons | current delivery stop |

## Backend Migration Path (out of scope for v1)

When the Node/Express backend is built:

1. Implement `routeApi.http.ts` against the same `RouteApi` interface.
2. Set `VITE_API_MODE=http` (`'mock'` is the default) and the swap is complete.
3. Reuse `domain/cascade.ts`, `domain/routeMachine.ts`, and `domain/routePlanner.ts` directly on the server (shared package or simple copy).
4. Delete `src/simulation/`. The store's `onTelemetry` subscription now receives real drone position over SSE instead of simulated.

The store, components, and tests are untouched by this migration.

## Testing Strategy

E2E is a first-class requirement, not a bolt-on. Several architecture decisions exist specifically to make E2E reliable: injectable `Clock`, deterministic mock API with named fixtures, `window.__droneTest` hooks gated by build flag, stable `data-testid` on every interactive element.

### Layer 1 — Pure unit tests (Vitest, node env)

Target: 100% coverage of `domain/`. Near-instant, no DOM, no timers.

- `routePlanner.test.ts` — fixture coords produce expected stop order; covers single-restaurant, two-restaurant, and edge cases (one delivery, all-distant deliveries).
- `cascade.test.ts` — pickup fail/skip cancels exactly the right `orderIds`; unrelated deliveries untouched.
- `routeMachine.test.ts` — every legal transition succeeds, every illegal transition throws. Defer flow asserts position change, status reset, `deferCount` increment, `currentStopIndex` invariants.

### Layer 2 — Component tests (Vitest, jsdom, React Testing Library)

- `StopList` — renders all stops, current visually distinguished, deferred badge shows count.
- `ActionCard` — buttons rendered depend on `stop.kind × status` (e.g., "Defer" only on delivery + arrived).
- `PhotoVerificationModal` — opens on delivery arrival, "Confirm Success" disabled until ack, focus trap, ESC closes as no-op.
- `DroneMarker` — given position prop, renders at expected map coords.

### Layer 3 — Integration tests (Vitest, store + mock API + injected clock)

Full action → API → cascade → store path with no DOM.

- Happy path through a fixture; assert store state at each transition.
- Pickup-fail cascade; assert dependent deliveries reach `canceled`.
- Defer integration; assert reordering, `deferCount`, `currentStopIndex` correctness.
- Persistence — reduce a route halfway, recreate the store from `localStorage`, assert state matches.

### Layer 4 — E2E (Playwright, real Chromium)

**Required infrastructure:**

- Injectable `Clock` so tests fast-forward simulation in milliseconds rather than wait for real seconds.
- `window.__droneTest = { loadFixture(name), advanceTime(ms), forceArrival() }` exposed only when `import.meta.env.DEV` or build flag set.
- `data-testid` on every interactive element: `stop-row-{id}`, `confirm-success`, `defer-button`, `photo-ack-checkbox`, `cannot-pickup`, `failure-reason-select`, etc.
- Page Object Model — `OperatorPage`, `PhotoModal`, `StopRow` — to keep tests readable and resilient to UI churn.

**Scenarios shipped at minimum (one Playwright file each, fresh fixture, no shared state):**

1. **Happy path** — load 2-pickup/5-delivery fixture; for each stop fast-forward to arrival, confirm success (with photo ack on deliveries), assert next stop activates, assert route completes.
2. **Pickup-fail cascade** — at first pickup click "Cannot pick up", select reason; assert all deliveries for that restaurant render as `canceled`; assert remaining route still flows.
3. **Defer & revisit** — at first delivery click "Defer"; assert stop moves to end of list with "Deferred 1×" badge; continue through other stops; assert drone returns to deferred stop; confirm success; assert route completes.
4. **Photo verification gating** — at delivery arrival modal opens; "Confirm Success" disabled; tick ack checkbox; button enables; click; assert outcome recorded.
5. **Delivery failure** — at delivery, choose "Report Failure" + reason; assert stop terminal with reason visible; assert drone advances.
6. **Refresh persistence** — partway through a run, `page.reload()`; assert app rehydrates to exact same state.

### What we explicitly don't test

- Snapshot tests — brittle, low-signal.
- Leaflet internals — third-party, trust.
- Real wall-clock timing — every time-dependent test uses the injected clock.
- Real network — no test hits the internet; map tiles are mocked or skipped in test mode.

### Scripts

- `npm test` — Vitest watch mode
- `npm run test:run` — Vitest one-shot for CI
- `npm run test:e2e` — Playwright headless
- `npm run test:e2e:ui` — Playwright UI mode for debugging
- `npm run test:all` — both, sequentially

## Out of Scope for v1

These are intentional non-goals to keep the take-home appropriately scoped. Each is a sensible follow-up.

- Multiple drones / fleet view.
- Real backend (Express + SSE) — designed for, not built in v1.
- Operator authentication, multiple operators.
- Real-time weather, no-fly zones, dynamic re-routing mid-flight.
- Customer notifications (SMS/email).
- Historical reporting dashboards.
- Mobile / tablet layouts.
- Drone heading and speed UI beyond a position dot and an ETA number.

## Success Criteria

- An operator can load the app, see a planned route on a map, watch the drone progress through every stop, confirm or reject what happens at each, and reach a "route complete" state.
- A pickup failure cascades visibly to the dependent deliveries.
- A deferred delivery returns to the end of the route and is revisited.
- Refreshing the page mid-run restores exact state.
- All six E2E scenarios pass on every commit.
- The mock API can be replaced with an HTTP implementation by editing one file (`api/index.ts` or `VITE_API_MODE`) without changes to the store, components, or tests.
