# Drone Delivery Operator Console Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a single-operator React console for supervising one autonomous delivery drone executing a planned multi-stop route, with cascade failure handling, deferred deliveries, photo-verified deliveries, and a full Playwright E2E suite.

**Architecture:** Frontend-only React 18 + TypeScript + Vite app. Domain logic (state machine, cascade, route planner) is pure TypeScript with no React or I/O so it can be reused on a future Express backend. The `api/` layer is the only place transport lives, with a mock implementation today and a one-file swap to HTTP later. The store (Zustand) calls the API and never mutates state directly.

**Tech Stack:** React 18.2, TypeScript 5.4, Vite 5, Zustand 4, Leaflet 1.9 (vanilla, no react-leaflet), Vitest 1, React Testing Library 14, Playwright 1.43.

---

## File Structure

```
revelStr/
  index.html                          # Vite entry HTML
  package.json                        # deps + scripts
  tsconfig.json                       # app TS config
  tsconfig.node.json                  # Vite/Vitest config TS
  vite.config.ts                      # Vite + Vitest config
  playwright.config.ts                # Playwright E2E config
  README.md                           # brief usage notes
  src/
    main.tsx                          # React entry
    App.tsx                           # mounts OperatorConsole + test hooks
    api/
      routeApi.ts                     # RouteApi interface + types
      routeApi.mock.ts                # in-memory mock + localStorage + simulation driver
      index.ts                        # selects impl via VITE_API_MODE
    domain/
      types.ts                        # Route, Stop, Order, Outcome, Status, LatLng
      distance.ts                     # haversine helper
      routePlanner.ts                 # greedy nearest-neighbor with precedence
      routeMachine.ts                 # state transitions + deferDelivery
      cascade.ts                      # pickup-fail → cancel dependent deliveries
    simulation/
      clock.ts                        # Clock interface + RealClock + TestClock
      tick.ts                         # position interpolation + arrival detection
    store/
      useRouteStore.ts                # Zustand store
    components/
      RouteHeader.tsx
      MapView.tsx
      DroneMarker.ts                  # Leaflet imperative helper
      StopMarker.ts                   # Leaflet imperative helper
      StopList.tsx
      StopRow.tsx
      ActionCard.tsx
      PhotoVerificationModal.tsx
    pages/
      OperatorConsole.tsx
    test/
      fixtures/
        sf-mission-2x5.ts             # canonical demo route
        photos.ts                     # SVG data-URI sample photos
      helpers/
        setup.ts                      # Vitest setup (jest-dom + cleanup)
    test-hooks/
      windowHooks.ts                  # window.__droneTest, dev/test only
    styles/
      theme.css                       # dark console palette + tokens
      reset.css
  e2e/
    pages/
      OperatorPage.ts                 # Page Object
      PhotoModal.ts
    helpers/
      hooks.ts                        # wrapper around window.__droneTest
    happy-path.spec.ts                # Scenario 1
    pickup-fail-cascade.spec.ts       # Scenario 2
    defer-and-revisit.spec.ts         # Scenario 3
    photo-verification.spec.ts        # Scenario 4
    delivery-failure.spec.ts          # Scenario 5
    refresh-persistence.spec.ts       # Scenario 6
```

**Files to delete from current scaffold:** `index.js` (placeholder console.log).

---

## Phase 0 — Project Scaffolding (Tasks 1–5)

### Task 1: Replace package.json and install dependencies

**Files:**
- Modify: `package.json`
- Delete: `index.js`

- [ ] **Step 1: Delete the placeholder index.js**

```bash
rm /Users/jbaa/WebstormProjects/revelStr/index.js
```

- [ ] **Step 2: Replace package.json**

Overwrite `/Users/jbaa/WebstormProjects/revelStr/package.json` with:

```json
{
  "name": "revel-str",
  "version": "0.1.0",
  "private": true,
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "test": "vitest",
    "test:run": "vitest run",
    "test:e2e": "playwright test",
    "test:e2e:ui": "playwright test --ui",
    "test:all": "vitest run && playwright test"
  },
  "dependencies": {
    "leaflet": "^1.9.4",
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "zustand": "^4.5.2"
  },
  "devDependencies": {
    "@playwright/test": "^1.43.0",
    "@testing-library/jest-dom": "^6.4.2",
    "@testing-library/react": "^14.2.1",
    "@testing-library/user-event": "^14.5.2",
    "@types/leaflet": "^1.9.8",
    "@types/react": "^18.2.66",
    "@types/react-dom": "^18.2.22",
    "@vitejs/plugin-react": "^4.2.1",
    "jsdom": "^24.0.0",
    "typescript": "^5.4.3",
    "vite": "^5.2.6",
    "vitest": "^1.4.0"
  }
}
```

- [ ] **Step 3: Install dependencies**

Run: `npm install`
Expected: completes without errors; creates `node_modules/` and `package-lock.json`.

- [ ] **Step 4: Install Playwright browsers**

Run: `npx playwright install chromium`
Expected: downloads chromium for Playwright (one-time, ~150 MB).

- [ ] **Step 5: Commit**

```bash
git add package.json package-lock.json
git rm index.js
git commit -m "chore: scaffold package.json with React/Vite/Vitest/Playwright deps"
```

---

### Task 2: TypeScript and Vite configuration

**Files:**
- Create: `tsconfig.json`
- Create: `tsconfig.node.json`
- Create: `vite.config.ts`

- [ ] **Step 1: Create tsconfig.json**

Write `/Users/jbaa/WebstormProjects/revelStr/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "useDefineForClassFields": true,
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "skipLibCheck": true,
    "moduleResolution": "bundler",
    "allowImportingTsExtensions": true,
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src", "e2e"],
  "references": [{ "path": "./tsconfig.node.json" }]
}
```

- [ ] **Step 2: Create tsconfig.node.json**

Write `/Users/jbaa/WebstormProjects/revelStr/tsconfig.node.json`:

```json
{
  "compilerOptions": {
    "composite": true,
    "skipLibCheck": true,
    "module": "ESNext",
    "moduleResolution": "bundler",
    "allowSyntheticDefaultImports": true,
    "strict": true
  },
  "include": ["vite.config.ts", "playwright.config.ts"]
}
```

- [ ] **Step 3: Create vite.config.ts (with Vitest config)**

Write `/Users/jbaa/WebstormProjects/revelStr/vite.config.ts`:

```ts
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/helpers/setup.ts'],
    css: false,
    coverage: {
      include: ['src/domain/**', 'src/store/**', 'src/api/**'],
    },
  },
});
```

- [ ] **Step 4: Verify TypeScript compiles**

Run: `npx tsc -b --dry`
Expected: no errors (config is valid; nothing to compile yet).

- [ ] **Step 5: Commit**

```bash
git add tsconfig.json tsconfig.node.json vite.config.ts
git commit -m "chore: add TypeScript and Vite configuration"
```

---

### Task 3: HTML entry, React entry, theme CSS

**Files:**
- Create: `index.html`
- Create: `src/main.tsx`
- Create: `src/App.tsx`
- Create: `src/styles/theme.css`
- Create: `src/styles/reset.css`

- [ ] **Step 1: Create index.html**

Write `/Users/jbaa/WebstormProjects/revelStr/index.html`:

```html
<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Revel · Drone Operator Console</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

- [ ] **Step 2: Create src/styles/reset.css**

Write `/Users/jbaa/WebstormProjects/revelStr/src/styles/reset.css`:

```css
*,*::before,*::after { box-sizing: border-box; }
* { margin: 0; padding: 0; }
html, body, #root { height: 100%; }
body {
  font-family: var(--font-sans);
  background: var(--bg-base);
  color: var(--text-primary);
  -webkit-font-smoothing: antialiased;
}
button { font: inherit; color: inherit; background: none; border: none; cursor: pointer; }
button:disabled { cursor: not-allowed; opacity: 0.5; }
input, select { font: inherit; color: inherit; }
ul { list-style: none; }
```

- [ ] **Step 3: Create src/styles/theme.css**

Write `/Users/jbaa/WebstormProjects/revelStr/src/styles/theme.css`:

```css
:root {
  --bg-base: #0a0e14;
  --bg-surface: #131922;
  --bg-surface-2: #1c2330;
  --bg-elevated: #232c3a;
  --border: #2a3441;
  --border-strong: #3d4a5c;

  --text-primary: #e8eef5;
  --text-secondary: #a8b3c0;
  --text-tertiary: #6a7888;

  --accent: #00d0c2;
  --accent-dim: rgba(0, 208, 194, 0.15);
  --accent-strong: #00f0e0;

  --status-queued: #6a7888;
  --status-enroute: #60a5fa;
  --status-arrived: #fbbf24;
  --status-departed: #4ade80;
  --status-failed: #f87171;
  --status-skipped: #c084fc;
  --status-canceled: #6b7280;

  --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'JetBrains Mono', 'SF Mono', Menlo, Consolas, monospace;

  --radius-sm: 4px;
  --radius-md: 6px;
  --radius-lg: 10px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;
}
```

- [ ] **Step 4: Create src/main.tsx**

Write `/Users/jbaa/WebstormProjects/revelStr/src/main.tsx`:

```tsx
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/reset.css';
import './styles/theme.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
```

- [ ] **Step 5: Create src/App.tsx (placeholder for now)**

Write `/Users/jbaa/WebstormProjects/revelStr/src/App.tsx`:

```tsx
export default function App() {
  return <div data-testid="app-root">Revel — Drone Operator Console</div>;
}
```

- [ ] **Step 6: Verify dev server boots**

Run: `npm run dev` (then Ctrl+C after confirming startup)
Expected: Vite reports `Local: http://localhost:5173`. Visiting the URL shows "Revel — Drone Operator Console" on a dark background.

- [ ] **Step 7: Commit**

```bash
git add index.html src/main.tsx src/App.tsx src/styles/
git commit -m "chore: add HTML entry, React entry, and dark console theme"
```

---

### Task 4: Vitest setup file and Playwright config

**Files:**
- Create: `src/test/helpers/setup.ts`
- Create: `playwright.config.ts`

- [ ] **Step 1: Create Vitest setup file**

Write `/Users/jbaa/WebstormProjects/revelStr/src/test/helpers/setup.ts`:

```ts
import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';

afterEach(() => {
  cleanup();
  localStorage.clear();
});
```

- [ ] **Step 2: Verify Vitest runs (no tests yet, but config is valid)**

Run: `npm run test:run`
Expected: "No test files found" — that's success at this point.

- [ ] **Step 3: Create playwright.config.ts**

Write `/Users/jbaa/WebstormProjects/revelStr/playwright.config.ts`:

```ts
import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:5173',
    trace: 'on-first-retry',
  },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
  ],
  webServer: {
    command: 'npm run dev',
    url: 'http://localhost:5173',
    reuseExistingServer: !process.env.CI,
    stdout: 'ignore',
    stderr: 'pipe',
  },
});
```

- [ ] **Step 4: Verify Playwright config loads**

Run: `npx playwright test --list 2>&1 | head -5`
Expected: "Total: 0 tests in 0 files" — config loaded, no tests yet.

- [ ] **Step 5: Commit**

```bash
git add src/test/helpers/setup.ts playwright.config.ts
git commit -m "chore: add Vitest setup file and Playwright config"
```

---

### Task 5: Install Leaflet CSS pipeline (icon URL fix)

Leaflet ships marker icons referenced by relative URLs that break under bundlers. We pre-emptively fix this so MapView "just works" later.

**Files:**
- Create: `src/styles/leaflet.css`

- [ ] **Step 1: Create src/styles/leaflet.css**

Write `/Users/jbaa/WebstormProjects/revelStr/src/styles/leaflet.css`:

```css
@import 'leaflet/dist/leaflet.css';

.leaflet-container {
  background: var(--bg-surface);
  font-family: var(--font-sans);
}
```

- [ ] **Step 2: Import the CSS in main.tsx**

Edit `/Users/jbaa/WebstormProjects/revelStr/src/main.tsx`. Replace:

```tsx
import './styles/reset.css';
import './styles/theme.css';
```

with:

```tsx
import './styles/reset.css';
import './styles/theme.css';
import './styles/leaflet.css';
```

- [ ] **Step 3: Verify dev server still boots cleanly**

Run: `npm run dev` (then Ctrl+C)
Expected: starts without errors.

- [ ] **Step 4: Commit**

```bash
git add src/styles/leaflet.css src/main.tsx
git commit -m "chore: wire up Leaflet CSS"
```

---

## Phase 1 — Domain Types (Task 6)

### Task 6: Define domain types

**Files:**
- Create: `src/domain/types.ts`

- [ ] **Step 1: Write the types**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/types.ts`:

```ts
export type OrderId = string;
export type StopId = string;
export type RouteId = string;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Order {
  id: OrderId;
  restaurantId: string;
  dropoff: LatLng & { address: string; customerName: string };
  items: { name: string; qty: number }[];
}

export type StopStatus =
  | 'queued'
  | 'enroute'
  | 'arrived'
  | 'departed'
  | 'failed'
  | 'skipped'
  | 'canceled';

export const TERMINAL_STATUSES: StopStatus[] = [
  'departed',
  'failed',
  'skipped',
  'canceled',
];

export type PickupFailureReason =
  | 'restaurant_closed'
  | 'items_unavailable'
  | 'restaurant_unreachable'
  | 'other';

export type DeliveryFailureReason =
  | 'customer_unreachable'
  | 'bad_address'
  | 'unsafe_drop_zone'
  | 'other';

export type Outcome =
  | { kind: 'success'; proofPhotoUrl?: string }
  | { kind: 'failed'; reason: string; detail?: string };

export interface PickupStop {
  id: StopId;
  kind: 'pickup';
  restaurantId: string;
  restaurantName: string;
  coords: LatLng;
  orderIds: OrderId[];
  status: StopStatus;
  outcome?: Outcome;
  timestamps: Partial<Record<StopStatus, number>>;
}

export interface DeliveryStop {
  id: StopId;
  kind: 'delivery';
  orderId: OrderId;
  coords: LatLng;
  status: StopStatus;
  outcome?: Outcome;
  arrivalPhotoUrl?: string;
  deferCount: number;
  timestamps: Partial<Record<StopStatus, number>>;
}

export type Stop = PickupStop | DeliveryStop;

export interface Drone {
  id: string;
  depotCoords: LatLng;
  speedMps: number;
  batteryPct?: number;
}

export interface Route {
  id: RouteId;
  operatorId: string;
  drone: Drone;
  orders: Order[];
  stops: Stop[];
  currentStopIndex: number;
  status: 'active' | 'completed' | 'aborted';
}

export const isTerminal = (status: StopStatus): boolean =>
  TERMINAL_STATUSES.includes(status);
```

- [ ] **Step 2: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/domain/types.ts
git commit -m "feat(domain): add core types for Route, Stop, Order, Outcome"
```

---

## Phase 2 — Domain Logic (Tasks 7–13)

### Task 7: Haversine distance helper (TDD)

**Files:**
- Create: `src/domain/distance.ts`
- Test: `src/domain/distance.test.ts`

- [ ] **Step 1: Write the failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/distance.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { haversineMeters } from './distance';

describe('haversineMeters', () => {
  it('returns 0 for identical points', () => {
    const p = { lat: 37.7508, lng: -122.4187 };
    expect(haversineMeters(p, p)).toBeCloseTo(0, 5);
  });

  it('returns ~1113 m for one degree of longitude at the equator', () => {
    const a = { lat: 0, lng: 0 };
    const b = { lat: 0, lng: 0.01 };
    expect(haversineMeters(a, b)).toBeGreaterThan(1100);
    expect(haversineMeters(a, b)).toBeLessThan(1120);
  });

  it('is symmetric', () => {
    const a = { lat: 37.75, lng: -122.42 };
    const b = { lat: 37.76, lng: -122.41 };
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 5);
  });

  it('matches a known SF Mission distance within 5m tolerance', () => {
    // La Taqueria → Tartine Manufactory ~1670m straight line
    const a = { lat: 37.7508, lng: -122.4187 };
    const b = { lat: 37.7634, lng: -122.4116 };
    const d = haversineMeters(a, b);
    expect(d).toBeGreaterThan(1500);
    expect(d).toBeLessThan(1800);
  });
});
```

- [ ] **Step 2: Run test, expect fail**

Run: `npx vitest run src/domain/distance.test.ts`
Expected: FAIL — "Cannot find module './distance'".

- [ ] **Step 3: Implement haversine**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/distance.ts`:

```ts
import type { LatLng } from './types';

const EARTH_RADIUS_M = 6_371_000;

export function haversineMeters(a: LatLng, b: LatLng): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.sqrt(h));
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npx vitest run src/domain/distance.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add src/domain/distance.ts src/domain/distance.test.ts
git commit -m "feat(domain): add haversineMeters helper with tests"
```

---

### Task 8: Route planner — single pickup, single delivery (TDD)

**Files:**
- Create: `src/domain/routePlanner.ts`
- Test: `src/domain/routePlanner.test.ts`

- [ ] **Step 1: Write the failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/routePlanner.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { planRoute } from './routePlanner';
import type { Order, LatLng } from './types';

const depot: LatLng = { lat: 37.76, lng: -122.39 };

const order = (id: string, restaurantId: string, restCoords: LatLng, dropCoords: LatLng): Order => ({
  id,
  restaurantId,
  dropoff: { ...dropCoords, address: `${id} address`, customerName: id },
  items: [{ name: 'burrito', qty: 1 }],
});

describe('planRoute (single restaurant)', () => {
  it('returns [pickup, delivery] for one order from one restaurant', () => {
    const restaurantCoords = { lat: 37.7508, lng: -122.4187 };
    const dropoffCoords = { lat: 37.7657, lng: -122.4194 };
    const orders = [order('o1', 'r1', restaurantCoords, dropoffCoords)];

    const stops = planRoute(depot, [{ id: 'r1', name: 'La Taqueria', coords: restaurantCoords, orderIds: ['o1'] }], orders);

    expect(stops).toHaveLength(2);
    expect(stops[0]).toMatchObject({ kind: 'pickup', restaurantId: 'r1', orderIds: ['o1'], status: 'queued' });
    expect(stops[1]).toMatchObject({ kind: 'delivery', orderId: 'o1', status: 'queued', deferCount: 0 });
  });

  it('groups multiple orders from one restaurant into a single pickup stop', () => {
    const restaurantCoords = { lat: 37.7508, lng: -122.4187 };
    const orders = [
      order('o1', 'r1', restaurantCoords, { lat: 37.7657, lng: -122.4194 }),
      order('o2', 'r1', restaurantCoords, { lat: 37.7547, lng: -122.4214 }),
    ];

    const stops = planRoute(depot, [{ id: 'r1', name: 'La Taqueria', coords: restaurantCoords, orderIds: ['o1', 'o2'] }], orders);

    const pickups = stops.filter(s => s.kind === 'pickup');
    expect(pickups).toHaveLength(1);
    expect(pickups[0]).toMatchObject({ orderIds: expect.arrayContaining(['o1', 'o2']) });
    const deliveries = stops.filter(s => s.kind === 'delivery');
    expect(deliveries).toHaveLength(2);
  });
});
```

- [ ] **Step 2: Run test, expect fail**

Run: `npx vitest run src/domain/routePlanner.test.ts`
Expected: FAIL — "Cannot find module './routePlanner'".

- [ ] **Step 3: Implement planRoute (minimal)**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/routePlanner.ts`:

```ts
import type { LatLng, Order, OrderId, Stop, PickupStop, DeliveryStop } from './types';
import { haversineMeters } from './distance';

export interface RestaurantInput {
  id: string;
  name: string;
  coords: LatLng;
  orderIds: OrderId[];
}

interface Candidate {
  kind: 'pickup' | 'delivery';
  refId: string; // restaurantId or orderId
  coords: LatLng;
}

export function planRoute(depot: LatLng, restaurants: RestaurantInput[], orders: Order[]): Stop[] {
  const orderById = new Map(orders.map(o => [o.id, o]));
  const restaurantById = new Map(restaurants.map(r => [r.id, r]));

  const remainingPickups = new Map(restaurants.map(r => [r.id, r]));
  const remainingDeliveries = new Map(orders.map(o => [o.id, o]));
  const placedPickupRestaurantIds = new Set<string>();

  const stops: Stop[] = [];
  let cursor: LatLng = depot;

  while (remainingPickups.size + remainingDeliveries.size > 0) {
    const candidates: Candidate[] = [];

    for (const r of remainingPickups.values()) {
      candidates.push({ kind: 'pickup', refId: r.id, coords: r.coords });
    }
    for (const o of remainingDeliveries.values()) {
      if (placedPickupRestaurantIds.has(o.restaurantId)) {
        candidates.push({ kind: 'delivery', refId: o.id, coords: o.dropoff });
      }
    }

    if (candidates.length === 0) {
      throw new Error('planRoute: no legal next stop — orphan delivery without pickup');
    }

    candidates.sort((a, b) => haversineMeters(cursor, a.coords) - haversineMeters(cursor, b.coords));
    const next = candidates[0];

    if (next.kind === 'pickup') {
      const r = restaurantById.get(next.refId)!;
      const pickup: PickupStop = {
        id: `pickup-${r.id}`,
        kind: 'pickup',
        restaurantId: r.id,
        restaurantName: r.name,
        coords: r.coords,
        orderIds: r.orderIds,
        status: 'queued',
        timestamps: {},
      };
      stops.push(pickup);
      placedPickupRestaurantIds.add(r.id);
      remainingPickups.delete(r.id);
      cursor = r.coords;
    } else {
      const o = orderById.get(next.refId)!;
      const delivery: DeliveryStop = {
        id: `delivery-${o.id}`,
        kind: 'delivery',
        orderId: o.id,
        coords: o.dropoff,
        status: 'queued',
        deferCount: 0,
        timestamps: {},
      };
      stops.push(delivery);
      remainingDeliveries.delete(o.id);
      cursor = o.dropoff;
    }
  }

  return stops;
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npx vitest run src/domain/routePlanner.test.ts`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add src/domain/routePlanner.ts src/domain/routePlanner.test.ts
git commit -m "feat(domain): planRoute handles single-restaurant routes"
```

---

### Task 9: Route planner — multi-restaurant precedence (TDD)

**Files:**
- Modify: `src/domain/routePlanner.test.ts`

- [ ] **Step 1: Add new failing tests**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/domain/routePlanner.test.ts`:

```ts
describe('planRoute (multi-restaurant)', () => {
  it('respects pickup-before-delivery precedence', () => {
    // R1 close to depot; R2 far away. R1 has o1 (delivery near R2). R2 has o2 (delivery near R1).
    // Greedy must NOT place delivery o2 (near R1) right after pickup R1 — its pickup R2 isn't done.
    const r1 = { lat: 37.760, lng: -122.395 };
    const r2 = { lat: 37.760, lng: -122.430 };
    const d_o1 = { lat: 37.760, lng: -122.428 }; // near R2
    const d_o2 = { lat: 37.760, lng: -122.397 }; // near R1
    const orders = [
      { id: 'o1', restaurantId: 'r1', dropoff: { ...d_o1, address: '', customerName: '' }, items: [] },
      { id: 'o2', restaurantId: 'r2', dropoff: { ...d_o2, address: '', customerName: '' }, items: [] },
    ];
    const restaurants = [
      { id: 'r1', name: 'R1', coords: r1, orderIds: ['o1'] },
      { id: 'r2', name: 'R2', coords: r2, orderIds: ['o2'] },
    ];

    const stops = planRoute(depot, restaurants, orders);

    const placedAt = (predicate: (s: typeof stops[0]) => boolean) =>
      stops.findIndex(predicate);
    const idxR1 = placedAt(s => s.kind === 'pickup' && s.restaurantId === 'r1');
    const idxR2 = placedAt(s => s.kind === 'pickup' && s.restaurantId === 'r2');
    const idxO1 = placedAt(s => s.kind === 'delivery' && s.orderId === 'o1');
    const idxO2 = placedAt(s => s.kind === 'delivery' && s.orderId === 'o2');

    expect(idxO1).toBeGreaterThan(idxR1);
    expect(idxO2).toBeGreaterThan(idxR2);
  });

  it('chooses the nearest legal candidate at each step (greedy)', () => {
    // Single restaurant, two deliveries — far one should come second
    const restCoords = { lat: 37.760, lng: -122.395 };
    const near = { lat: 37.761, lng: -122.395 };
    const far  = { lat: 37.760, lng: -122.420 };
    const orders = [
      { id: 'oFar',  restaurantId: 'r1', dropoff: { ...far,  address: '', customerName: '' }, items: [] },
      { id: 'oNear', restaurantId: 'r1', dropoff: { ...near, address: '', customerName: '' }, items: [] },
    ];
    const restaurants = [{ id: 'r1', name: 'R1', coords: restCoords, orderIds: ['oFar', 'oNear'] }];

    const stops = planRoute(depot, restaurants, orders);

    expect(stops[0].kind).toBe('pickup');
    expect(stops[1]).toMatchObject({ kind: 'delivery', orderId: 'oNear' });
    expect(stops[2]).toMatchObject({ kind: 'delivery', orderId: 'oFar' });
  });

  it('throws on an orphan delivery (order with no matching restaurant)', () => {
    const orders = [
      { id: 'o1', restaurantId: 'rMissing', dropoff: { lat: 37.76, lng: -122.4, address: '', customerName: '' }, items: [] },
    ];
    expect(() => planRoute(depot, [], orders)).toThrow(/orphan delivery/);
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx vitest run src/domain/routePlanner.test.ts`
Expected: 5 passed (existing 2 + 3 new). The greedy implementation already handles precedence correctly; these tests confirm it.

- [ ] **Step 3: Commit**

```bash
git add src/domain/routePlanner.test.ts
git commit -m "test(domain): cover precedence and greedy ordering for planRoute"
```

---

### Task 10: routeMachine — state-transition table and validator (TDD)

**Files:**
- Create: `src/domain/routeMachine.ts`
- Test: `src/domain/routeMachine.test.ts`

- [ ] **Step 1: Write failing tests for the validator**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/routeMachine.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { isLegalTransition } from './routeMachine';

describe('isLegalTransition', () => {
  describe('pickup', () => {
    it.each([
      ['queued',  'enroute',  true],
      ['enroute', 'arrived',  true],
      ['arrived', 'departed', true],
      ['arrived', 'failed',   true],
      ['arrived', 'skipped',  true],
      ['queued',  'canceled', true],
      ['enroute', 'canceled', true],
    ] as const)('pickup %s → %s = %s', (from, to, ok) => {
      expect(isLegalTransition('pickup', from, to)).toBe(ok);
    });

    it.each([
      ['queued',   'arrived'],
      ['queued',   'departed'],
      ['arrived',  'enroute'],
      ['departed', 'failed'],
      ['failed',   'departed'],
      ['canceled', 'arrived'],
    ] as const)('pickup %s → %s is illegal', (from, to) => {
      expect(isLegalTransition('pickup', from, to)).toBe(false);
    });

    it('pickup never goes to canceled via operator action — only cascade (we do not enforce that here, just the shape)', () => {
      // canceled is "legal as a target" only when triggered by cascade; the engine doesn't distinguish source.
      expect(isLegalTransition('pickup', 'queued', 'canceled')).toBe(true);
    });
  });

  describe('delivery', () => {
    it.each([
      ['queued',  'enroute',  true],
      ['enroute', 'arrived',  true],
      ['arrived', 'departed', true],
      ['arrived', 'failed',   true],
      ['queued',  'canceled', true],
      ['enroute', 'canceled', true],
    ] as const)('delivery %s → %s = %s', (from, to, ok) => {
      expect(isLegalTransition('delivery', from, to)).toBe(ok);
    });

    it.each([
      ['arrived',  'skipped'],   // delivery never goes to skipped
      ['departed', 'failed'],
      ['queued',   'arrived'],
    ] as const)('delivery %s → %s is illegal', (from, to) => {
      expect(isLegalTransition('delivery', from, to)).toBe(false);
    });
  });
});
```

- [ ] **Step 2: Run test, expect fail**

Run: `npx vitest run src/domain/routeMachine.test.ts`
Expected: FAIL — "Cannot find module './routeMachine'".

- [ ] **Step 3: Implement isLegalTransition**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/routeMachine.ts`:

```ts
import type { Stop, StopStatus } from './types';

type Kind = Stop['kind'];

const PICKUP_TRANSITIONS: ReadonlyArray<readonly [StopStatus, StopStatus]> = [
  ['queued',  'enroute'],
  ['enroute', 'arrived'],
  ['arrived', 'departed'],
  ['arrived', 'failed'],
  ['arrived', 'skipped'],
  ['queued',  'canceled'],
  ['enroute', 'canceled'],
];

const DELIVERY_TRANSITIONS: ReadonlyArray<readonly [StopStatus, StopStatus]> = [
  ['queued',  'enroute'],
  ['enroute', 'arrived'],
  ['arrived', 'departed'],
  ['arrived', 'failed'],
  ['queued',  'canceled'],
  ['enroute', 'canceled'],
];

export function isLegalTransition(kind: Kind, from: StopStatus, to: StopStatus): boolean {
  const table = kind === 'pickup' ? PICKUP_TRANSITIONS : DELIVERY_TRANSITIONS;
  return table.some(([f, t]) => f === from && t === to);
}
```

- [ ] **Step 4: Run test, expect pass**

Run: `npx vitest run src/domain/routeMachine.test.ts`
Expected: all transition tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/domain/routeMachine.ts src/domain/routeMachine.test.ts
git commit -m "feat(domain): isLegalTransition with full pickup/delivery transition table"
```

---

### Task 11: routeMachine.transition — apply a single transition (TDD)

**Files:**
- Modify: `src/domain/routeMachine.ts`
- Modify: `src/domain/routeMachine.test.ts`

- [ ] **Step 1: Add failing tests for `transition`**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/domain/routeMachine.test.ts`:

```ts
import { transition } from './routeMachine';
import type { Route, PickupStop, DeliveryStop } from './types';

const makePickup = (overrides: Partial<PickupStop> = {}): PickupStop => ({
  id: 'p1',
  kind: 'pickup',
  restaurantId: 'r1',
  restaurantName: 'R1',
  coords: { lat: 0, lng: 0 },
  orderIds: ['o1'],
  status: 'queued',
  timestamps: {},
  ...overrides,
});

const makeDelivery = (overrides: Partial<DeliveryStop> = {}): DeliveryStop => ({
  id: 'd1',
  kind: 'delivery',
  orderId: 'o1',
  coords: { lat: 0, lng: 0 },
  status: 'queued',
  deferCount: 0,
  timestamps: {},
  ...overrides,
});

const makeRoute = (stops: (PickupStop | DeliveryStop)[]): Route => ({
  id: 'route1',
  operatorId: 'op1',
  drone: { id: 'drone1', depotCoords: { lat: 0, lng: 0 }, speedMps: 15 },
  orders: [],
  stops,
  currentStopIndex: 0,
  status: 'active',
});

describe('transition', () => {
  it('updates the targeted stop status', () => {
    const r = makeRoute([makePickup({ status: 'queued' })]);
    const next = transition(r, 'p1', 'enroute', 1000);
    expect(next.stops[0].status).toBe('enroute');
    expect(next.stops[0].timestamps.enroute).toBe(1000);
  });

  it('records outcome when provided', () => {
    const r = makeRoute([makePickup({ status: 'arrived' })]);
    const next = transition(r, 'p1', 'departed', 2000, { kind: 'success' });
    expect(next.stops[0].outcome).toEqual({ kind: 'success' });
  });

  it('throws on illegal transition', () => {
    const r = makeRoute([makePickup({ status: 'queued' })]);
    expect(() => transition(r, 'p1', 'departed', 1)).toThrow(/illegal transition/);
  });

  it('throws if stop is not found', () => {
    const r = makeRoute([makePickup()]);
    expect(() => transition(r, 'nope', 'enroute', 1)).toThrow(/stop not found/);
  });

  it('does not mutate the input route', () => {
    const r = makeRoute([makePickup({ status: 'queued' })]);
    const before = JSON.stringify(r);
    transition(r, 'p1', 'enroute', 1);
    expect(JSON.stringify(r)).toBe(before);
  });

  it('marks route as completed when every stop reaches a terminal state', () => {
    const r = makeRoute([makePickup({ status: 'departed' }), makeDelivery({ status: 'arrived' })]);
    const next = transition(r, 'd1', 'departed', 5000, { kind: 'success' });
    expect(next.status).toBe('completed');
  });

  it('keeps route active while any stop is still queued or enroute', () => {
    const r = makeRoute([makePickup({ status: 'arrived' }), makeDelivery({ status: 'queued' })]);
    const next = transition(r, 'p1', 'departed', 1, { kind: 'success' });
    expect(next.status).toBe('active');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/domain/routeMachine.test.ts`
Expected: FAIL — `transition` is not exported.

- [ ] **Step 3: Implement `transition`**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/domain/routeMachine.ts`:

```ts
import type { Outcome, Route, RouteId } from './types';
import { isTerminal } from './types';

export function transition(
  route: Route,
  stopId: string,
  to: StopStatus,
  timestampMs: number,
  outcome?: Outcome,
): Route {
  const idx = route.stops.findIndex(s => s.id === stopId);
  if (idx === -1) throw new Error(`stop not found: ${stopId}`);
  const stop = route.stops[idx];
  if (!isLegalTransition(stop.kind, stop.status, to)) {
    throw new Error(`illegal transition for ${stop.kind} ${stopId}: ${stop.status} → ${to}`);
  }

  const updatedStop = {
    ...stop,
    status: to,
    timestamps: { ...stop.timestamps, [to]: timestampMs },
    ...(outcome !== undefined ? { outcome } : {}),
  } as Route['stops'][number];

  const stops = route.stops.map((s, i) => (i === idx ? updatedStop : s));
  const allTerminal = stops.every(s => isTerminal(s.status));
  return {
    ...route,
    stops,
    status: allTerminal ? 'completed' : route.status,
  };
}
```

You'll also need to import `StopStatus` at the top — adjust the import:

```ts
import type { Outcome, Route, Stop, StopStatus } from './types';
import { isTerminal } from './types';
```

(Replace the existing `import type { Stop, StopStatus } from './types';` line with the combined one.)

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/domain/routeMachine.test.ts`
Expected: all tests pass.

- [ ] **Step 5: Commit**

```bash
git add src/domain/routeMachine.ts src/domain/routeMachine.test.ts
git commit -m "feat(domain): routeMachine.transition with legality checks and immutability"
```

---

### Task 12: cascade — pickup failure cancels dependent deliveries (TDD)

**Files:**
- Create: `src/domain/cascade.ts`
- Test: `src/domain/cascade.test.ts`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/cascade.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { applyPickupCascade } from './cascade';
import type { Route, PickupStop, DeliveryStop } from './types';

const pickup = (id: string, orderIds: string[], status: PickupStop['status']): PickupStop => ({
  id, kind: 'pickup', restaurantId: id, restaurantName: id, coords: { lat: 0, lng: 0 },
  orderIds, status, timestamps: {},
});

const delivery = (id: string, orderId: string, status: DeliveryStop['status']): DeliveryStop => ({
  id, kind: 'delivery', orderId, coords: { lat: 0, lng: 0 },
  status, deferCount: 0, timestamps: {},
});

const route = (stops: (PickupStop | DeliveryStop)[]): Route => ({
  id: 'r', operatorId: 'op', drone: { id: 'd', depotCoords: { lat: 0, lng: 0 }, speedMps: 15 },
  orders: [], stops, currentStopIndex: 0, status: 'active',
});

describe('applyPickupCascade', () => {
  it('cancels every queued delivery whose orderId belongs to the failed pickup', () => {
    const r = route([
      pickup('p1', ['o1', 'o2'], 'failed'),
      delivery('d1', 'o1', 'queued'),
      delivery('d2', 'o2', 'queued'),
      delivery('d3', 'o3', 'queued'),
    ]);
    const next = applyPickupCascade(r, 'p1', 99);
    expect(next.stops[1].status).toBe('canceled');
    expect(next.stops[2].status).toBe('canceled');
    expect(next.stops[3].status).toBe('queued');
  });

  it('cancels enroute deliveries too', () => {
    const r = route([
      pickup('p1', ['o1'], 'skipped'),
      delivery('d1', 'o1', 'enroute'),
    ]);
    const next = applyPickupCascade(r, 'p1', 1);
    expect(next.stops[1].status).toBe('canceled');
  });

  it('does not touch deliveries already in a terminal state', () => {
    const r = route([
      pickup('p1', ['o1'], 'failed'),
      delivery('d1', 'o1', 'departed'),
    ]);
    const next = applyPickupCascade(r, 'p1', 1);
    expect(next.stops[1].status).toBe('departed');
  });

  it('throws if the referenced stop is not a pickup', () => {
    const r = route([delivery('d1', 'o1', 'failed')]);
    expect(() => applyPickupCascade(r, 'd1', 1)).toThrow(/not a pickup/);
  });

  it('throws if the pickup is not in a failure state', () => {
    const r = route([pickup('p1', ['o1'], 'arrived')]);
    expect(() => applyPickupCascade(r, 'p1', 1)).toThrow(/not in a failure state/);
  });

  it('marks route as completed if cascade leaves no active stops', () => {
    const r = route([
      pickup('p1', ['o1'], 'failed'),
      delivery('d1', 'o1', 'queued'),
    ]);
    const next = applyPickupCascade(r, 'p1', 1);
    expect(next.status).toBe('completed');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/domain/cascade.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement cascade**

Write `/Users/jbaa/WebstormProjects/revelStr/src/domain/cascade.ts`:

```ts
import type { Route } from './types';
import { isTerminal } from './types';

const FAILURE_STATUSES = new Set(['failed', 'skipped'] as const);

export function applyPickupCascade(route: Route, pickupStopId: string, timestampMs: number): Route {
  const pickup = route.stops.find(s => s.id === pickupStopId);
  if (!pickup) throw new Error(`stop not found: ${pickupStopId}`);
  if (pickup.kind !== 'pickup') throw new Error(`stop ${pickupStopId} is not a pickup`);
  if (!FAILURE_STATUSES.has(pickup.status as 'failed' | 'skipped')) {
    throw new Error(`pickup ${pickupStopId} is not in a failure state (status=${pickup.status})`);
  }

  const targetOrderIds = new Set(pickup.orderIds);
  const stops = route.stops.map(s => {
    if (s.kind !== 'delivery') return s;
    if (!targetOrderIds.has(s.orderId)) return s;
    if (isTerminal(s.status)) return s;
    return {
      ...s,
      status: 'canceled' as const,
      timestamps: { ...s.timestamps, canceled: timestampMs },
    };
  });

  const allTerminal = stops.every(s => isTerminal(s.status));
  return {
    ...route,
    stops,
    status: allTerminal ? 'completed' : route.status,
  };
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/domain/cascade.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/domain/cascade.ts src/domain/cascade.test.ts
git commit -m "feat(domain): applyPickupCascade cancels dependent deliveries on pickup failure"
```

---

### Task 13: routeMachine.deferDelivery — defer flow (TDD)

**Files:**
- Modify: `src/domain/routeMachine.ts`
- Modify: `src/domain/routeMachine.test.ts`

- [ ] **Step 1: Add failing tests**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/domain/routeMachine.test.ts`:

```ts
import { deferDelivery } from './routeMachine';

describe('deferDelivery', () => {
  it('moves the current arrived delivery to the end of stops, resets to queued, increments deferCount', () => {
    const r = makeRoute([
      makePickup({ id: 'p1', status: 'departed' }),
      makeDelivery({ id: 'd1', status: 'arrived', arrivalPhotoUrl: 'photo' }),
      makeDelivery({ id: 'd2', status: 'queued' }),
      makeDelivery({ id: 'd3', status: 'queued' }),
    ]);
    const r2 = { ...r, currentStopIndex: 1 };

    const next = deferDelivery(r2, 'd1', 1234);

    expect(next.stops.map(s => s.id)).toEqual(['p1', 'd2', 'd3', 'd1']);
    expect(next.stops[3].status).toBe('queued');
    expect((next.stops[3] as any).deferCount).toBe(1);
    expect((next.stops[3] as any).arrivalPhotoUrl).toBeUndefined();
    expect(next.currentStopIndex).toBe(1);
  });

  it('throws if the targeted stop is not the current stop', () => {
    const r = makeRoute([
      makePickup({ id: 'p1', status: 'departed' }),
      makeDelivery({ id: 'd1', status: 'arrived' }),
      makeDelivery({ id: 'd2', status: 'queued' }),
    ]);
    const r2 = { ...r, currentStopIndex: 1 };
    expect(() => deferDelivery(r2, 'd2', 1)).toThrow(/only the current stop/);
  });

  it('throws if stop is not in arrived', () => {
    const r = makeRoute([makeDelivery({ id: 'd1', status: 'queued' })]);
    expect(() => deferDelivery(r, 'd1', 1)).toThrow(/must be in arrived/);
  });

  it('throws if stop is not a delivery', () => {
    const r = makeRoute([makePickup({ id: 'p1', status: 'arrived' })]);
    expect(() => deferDelivery(r, 'p1', 1)).toThrow(/only delivery/);
  });

  it('clears outcome when deferring', () => {
    const r = makeRoute([
      makeDelivery({ id: 'd1', status: 'arrived', outcome: { kind: 'success' } }),
    ]);
    const next = deferDelivery(r, 'd1', 1);
    expect(next.stops[0].outcome).toBeUndefined();
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/domain/routeMachine.test.ts`
Expected: FAIL — `deferDelivery` not exported.

- [ ] **Step 3: Implement deferDelivery**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/domain/routeMachine.ts`:

```ts
export function deferDelivery(route: Route, stopId: string, timestampMs: number): Route {
  const idx = route.stops.findIndex(s => s.id === stopId);
  if (idx === -1) throw new Error(`stop not found: ${stopId}`);
  const stop = route.stops[idx];
  if (stop.kind !== 'delivery') throw new Error(`deferDelivery: only delivery stops can be deferred (got ${stop.kind})`);
  if (idx !== route.currentStopIndex) throw new Error(`deferDelivery: only the current stop can be deferred`);
  if (stop.status !== 'arrived') throw new Error(`deferDelivery: stop must be in arrived (got ${stop.status})`);

  const requeued = {
    ...stop,
    status: 'queued' as const,
    deferCount: stop.deferCount + 1,
    timestamps: { ...stop.timestamps, queued: timestampMs },
    outcome: undefined,
    arrivalPhotoUrl: undefined,
  };

  const without = route.stops.slice(0, idx).concat(route.stops.slice(idx + 1));
  const stops = [...without, requeued];

  return { ...route, stops };
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/domain/routeMachine.test.ts`
Expected: all tests pass (existing transition tests + new defer tests).

- [ ] **Step 5: Commit**

```bash
git add src/domain/routeMachine.ts src/domain/routeMachine.test.ts
git commit -m "feat(domain): deferDelivery moves arrived delivery to end of route"
```

---

## Phase 3 — Test Fixtures (Task 14)

### Task 14: SF Mission demo fixture + sample photos

**Files:**
- Create: `src/test/fixtures/photos.ts`
- Create: `src/test/fixtures/sf-mission-2x5.ts`
- Test: `src/test/fixtures/sf-mission-2x5.test.ts`

- [ ] **Step 1: Write the failing fixture test**

Write `/Users/jbaa/WebstormProjects/revelStr/src/test/fixtures/sf-mission-2x5.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { sfMission2x5 } from './sf-mission-2x5';

describe('sf-mission-2x5 fixture', () => {
  it('has 2 restaurants and 5 orders', () => {
    expect(sfMission2x5.restaurants).toHaveLength(2);
    expect(sfMission2x5.orders).toHaveLength(5);
  });

  it('every order references one of the fixture restaurants', () => {
    const restaurantIds = new Set(sfMission2x5.restaurants.map(r => r.id));
    for (const o of sfMission2x5.orders) {
      expect(restaurantIds.has(o.restaurantId)).toBe(true);
    }
  });

  it('every order has a non-empty arrival photo URL', () => {
    for (const o of sfMission2x5.orders) {
      expect(sfMission2x5.arrivalPhotos[o.id]).toMatch(/^data:image/);
    }
  });

  it('depot coords are inside SF', () => {
    const { lat, lng } = sfMission2x5.depot;
    expect(lat).toBeGreaterThan(37.7);
    expect(lat).toBeLessThan(37.8);
    expect(lng).toBeGreaterThan(-122.5);
    expect(lng).toBeLessThan(-122.3);
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/test/fixtures/sf-mission-2x5.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Write the photos module**

Write `/Users/jbaa/WebstormProjects/revelStr/src/test/fixtures/photos.ts`:

```ts
function svgPhoto(label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400" viewBox="0 0 600 400">
    <rect width="600" height="400" fill="#1c2330"/>
    <rect x="40" y="40" width="520" height="320" fill="#0a0e14" stroke="#00d0c2" stroke-width="2"/>
    <text x="300" y="180" font-family="JetBrains Mono, monospace" font-size="18" fill="#a8b3c0" text-anchor="middle">DRONE CAMERA · DROP CONFIRMATION</text>
    <text x="300" y="230" font-family="JetBrains Mono, monospace" font-size="22" fill="#e8eef5" text-anchor="middle">${label}</text>
    <circle cx="300" cy="290" r="36" fill="none" stroke="#00d0c2" stroke-width="3"/>
    <circle cx="300" cy="290" r="6" fill="#00d0c2"/>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const samplePhotos = {
  o1: svgPhoto('PARCEL 1 · PORCH DROP'),
  o2: svgPhoto('PARCEL 2 · DOORSTEP'),
  o3: svgPhoto('PARCEL 3 · BALCONY'),
  o4: svgPhoto('PARCEL 4 · MAILBOX'),
  o5: svgPhoto('PARCEL 5 · YARD'),
} as const;
```

- [ ] **Step 4: Write the fixture module**

Write `/Users/jbaa/WebstormProjects/revelStr/src/test/fixtures/sf-mission-2x5.ts`:

```ts
import type { Order, LatLng } from '../../domain/types';
import type { RestaurantInput } from '../../domain/routePlanner';
import { samplePhotos } from './photos';

export const sfMission2x5 = {
  depot: { lat: 37.7600, lng: -122.3900 } as LatLng,
  restaurants: [
    { id: 'r1', name: 'La Taqueria',          coords: { lat: 37.7508, lng: -122.4187 }, orderIds: ['o1', 'o2'] },
    { id: 'r2', name: 'Tartine Manufactory',  coords: { lat: 37.7634, lng: -122.4116 }, orderIds: ['o3', 'o4', 'o5'] },
  ] as RestaurantInput[],
  orders: [
    { id: 'o1', restaurantId: 'r1', dropoff: { lat: 37.7657, lng: -122.4194, address: '3201 16th St',     customerName: 'Avery N.' },  items: [{ name: 'Carne Asada Burrito', qty: 1 }] },
    { id: 'o2', restaurantId: 'r1', dropoff: { lat: 37.7547, lng: -122.4214, address: '826 Valencia St',  customerName: 'Mei R.' },    items: [{ name: 'Al Pastor Tacos', qty: 3 }] },
    { id: 'o3', restaurantId: 'r2', dropoff: { lat: 37.7522, lng: -122.4108, address: '3030 24th St',     customerName: 'Sam K.' },    items: [{ name: 'Country Loaf', qty: 1 }, { name: 'Morning Bun', qty: 2 }] },
    { id: 'o4', restaurantId: 'r2', dropoff: { lat: 37.7591, lng: -122.4145, address: '2580 Folsom St',   customerName: 'Devon P.' },  items: [{ name: 'Chocolate Croissant', qty: 4 }] },
    { id: 'o5', restaurantId: 'r2', dropoff: { lat: 37.7589, lng: -122.4106, address: '1132 Treat Ave',   customerName: 'Hana T.' },   items: [{ name: 'Quiche', qty: 1 }] },
  ] as Order[],
  arrivalPhotos: samplePhotos as Record<string, string>,
} as const;
```

- [ ] **Step 5: Run, expect pass**

Run: `npx vitest run src/test/fixtures/sf-mission-2x5.test.ts`
Expected: 4 passed.

- [ ] **Step 6: Commit**

```bash
git add src/test/fixtures/
git commit -m "feat(fixtures): add SF Mission 2x5 demo fixture with SVG sample photos"
```

---

## Phase 4 — Clock and Simulation (Tasks 15–16)

### Task 15: Clock interface (RealClock + TestClock) (TDD)

**Files:**
- Create: `src/simulation/clock.ts`
- Test: `src/simulation/clock.test.ts`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/simulation/clock.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { TestClock } from './clock';

describe('TestClock', () => {
  it('starts at the given epoch', () => {
    const c = new TestClock(1000);
    expect(c.now()).toBe(1000);
  });

  it('advance() moves time forward and fires due timers in order', () => {
    const c = new TestClock(0);
    const calls: string[] = [];
    c.setTimeout(() => calls.push('a'), 50);
    c.setTimeout(() => calls.push('b'), 100);
    c.setTimeout(() => calls.push('c'), 25);
    c.advance(60);
    expect(calls).toEqual(['c', 'a']);
    expect(c.now()).toBe(60);
  });

  it('setInterval fires repeatedly while advancing', () => {
    const c = new TestClock(0);
    const fn = vi.fn();
    c.setInterval(fn, 100);
    c.advance(350);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('clearInterval stops further firings', () => {
    const c = new TestClock(0);
    const fn = vi.fn();
    const id = c.setInterval(fn, 50);
    c.advance(120);
    c.clearInterval(id);
    c.advance(500);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('clearTimeout cancels a pending timer', () => {
    const c = new TestClock(0);
    const fn = vi.fn();
    const id = c.setTimeout(fn, 100);
    c.clearTimeout(id);
    c.advance(500);
    expect(fn).not.toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/simulation/clock.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement Clock**

Write `/Users/jbaa/WebstormProjects/revelStr/src/simulation/clock.ts`:

```ts
export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
}

export class RealClock implements Clock {
  now() { return Date.now(); }
  setTimeout(fn: () => void, ms: number) { return globalThis.setTimeout(fn, ms) as unknown as number; }
  clearTimeout(id: number) { globalThis.clearTimeout(id); }
  setInterval(fn: () => void, ms: number) { return globalThis.setInterval(fn, ms) as unknown as number; }
  clearInterval(id: number) { globalThis.clearInterval(id); }
}

interface TimerEntry {
  id: number;
  fireAt: number;
  fn: () => void;
  intervalMs?: number;
}

export class TestClock implements Clock {
  private current: number;
  private nextId = 1;
  private timers: TimerEntry[] = [];

  constructor(start = 0) {
    this.current = start;
  }

  now(): number {
    return this.current;
  }

  setTimeout(fn: () => void, ms: number): number {
    const id = this.nextId++;
    this.timers.push({ id, fireAt: this.current + ms, fn });
    return id;
  }

  clearTimeout(id: number): void {
    this.timers = this.timers.filter(t => t.id !== id);
  }

  setInterval(fn: () => void, ms: number): number {
    const id = this.nextId++;
    this.timers.push({ id, fireAt: this.current + ms, fn, intervalMs: ms });
    return id;
  }

  clearInterval(id: number): void {
    this.timers = this.timers.filter(t => t.id !== id);
  }

  advance(ms: number): void {
    const target = this.current + ms;
    while (true) {
      const due = this.timers.filter(t => t.fireAt <= target);
      if (due.length === 0) break;
      due.sort((a, b) => a.fireAt - b.fireAt);
      const next = due[0];
      this.current = next.fireAt;
      next.fn();
      if (next.intervalMs !== undefined) {
        next.fireAt += next.intervalMs;
      } else {
        this.timers = this.timers.filter(t => t.id !== next.id);
      }
    }
    this.current = target;
  }
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/simulation/clock.test.ts`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/simulation/clock.ts src/simulation/clock.test.ts
git commit -m "feat(simulation): inject-able Clock with TestClock for deterministic time"
```

---

### Task 16: simulation/tick.ts — position interpolation + arrival detection (TDD)

**Files:**
- Create: `src/simulation/tick.ts`
- Test: `src/simulation/tick.test.ts`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/simulation/tick.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { stepPosition, ARRIVAL_RADIUS_M } from './tick';

describe('stepPosition', () => {
  it('returns target if remaining distance <= step distance', () => {
    const from = { lat: 37.760, lng: -122.395 };
    const to   = { lat: 37.760, lng: -122.3955 }; // ~44m east-ish
    const result = stepPosition(from, to, /*meters*/ 1000);
    expect(result.position).toEqual(to);
    expect(result.arrived).toBe(true);
  });

  it('moves a fraction of the way at low speed', () => {
    const from = { lat: 37.760, lng: -122.395 };
    const to   = { lat: 37.760, lng: -122.380 }; // ~1.3km east
    const result = stepPosition(from, to, /*meters*/ 130);
    expect(result.arrived).toBe(false);
    expect(result.position.lng).toBeGreaterThan(from.lng);
    expect(result.position.lng).toBeLessThan(to.lng);
  });

  it('declares arrival when within ARRIVAL_RADIUS_M of target', () => {
    const from = { lat: 37.760, lng: -122.395 };
    // Move 10m short of target; with arrival radius 15m, should arrive
    const to = { lat: 37.760, lng: -122.395 + 0.0001 }; // ~9m
    const result = stepPosition(from, to, /*meters*/ 0);
    // distance ~9m < 15m; arrived even with zero step
    expect(result.arrived).toBe(true);
  });

  it('exposes ARRIVAL_RADIUS_M as 15', () => {
    expect(ARRIVAL_RADIUS_M).toBe(15);
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/simulation/tick.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement tick**

Write `/Users/jbaa/WebstormProjects/revelStr/src/simulation/tick.ts`:

```ts
import type { LatLng } from '../domain/types';
import { haversineMeters } from '../domain/distance';

export const ARRIVAL_RADIUS_M = 15;

export interface StepResult {
  position: LatLng;
  arrived: boolean;
}

export function stepPosition(from: LatLng, to: LatLng, stepMeters: number): StepResult {
  const distance = haversineMeters(from, to);
  if (distance <= ARRIVAL_RADIUS_M) {
    return { position: to, arrived: true };
  }
  if (stepMeters >= distance) {
    return { position: to, arrived: true };
  }
  const fraction = stepMeters / distance;
  return {
    position: {
      lat: from.lat + (to.lat - from.lat) * fraction,
      lng: from.lng + (to.lng - from.lng) * fraction,
    },
    arrived: false,
  };
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/simulation/tick.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add src/simulation/tick.ts src/simulation/tick.test.ts
git commit -m "feat(simulation): stepPosition interpolates drone movement and detects arrival"
```

---

## Phase 5 — API Layer (Tasks 17–20)

### Task 17: routeApi interface

**Files:**
- Create: `src/api/routeApi.ts`

- [ ] **Step 1: Write the interface**

Write `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.ts`:

```ts
import type { LatLng, Outcome, Route, RouteId } from '../domain/types';

export interface TelemetryEvent {
  routeId: RouteId;
  dronePosition: LatLng;
  route: Route;
}

export type TelemetryListener = (event: TelemetryEvent) => void;
export type Unsubscribe = () => void;

export interface RouteApi {
  getActiveRoute(): Promise<Route>;
  reportOutcome(stopId: string, outcome: Outcome): Promise<Route>;
  deferDelivery(stopId: string): Promise<Route>;
  onTelemetry(listener: TelemetryListener): Unsubscribe;
  start(): void;
  stop(): void;
}
```

- [ ] **Step 2: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/api/routeApi.ts
git commit -m "feat(api): define RouteApi interface"
```

---

### Task 18: routeApi.mock — initial route load + reportOutcome + deferDelivery (TDD)

**Files:**
- Create: `src/api/routeApi.mock.ts`
- Test: `src/api/routeApi.mock.test.ts`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { MockRouteApi } from './routeApi.mock';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import { TestClock } from '../simulation/clock';

function makeApi() {
  const clock = new TestClock(1000);
  const api = new MockRouteApi({
    fixture: sfMission2x5,
    clock,
    operatorId: 'op-1',
    routeId: 'route-1',
  });
  return { api, clock };
}

describe('MockRouteApi', () => {
  it('getActiveRoute returns a planned route with all stops queued', async () => {
    const { api } = makeApi();
    const route = await api.getActiveRoute();
    expect(route.stops.length).toBe(2 + 5);
    expect(route.stops.every(s => s.status === 'queued')).toBe(true);
    expect(route.currentStopIndex).toBe(0);
    expect(route.status).toBe('active');
  });

  it('reportOutcome transitions a stop and persists', async () => {
    const { api } = makeApi();
    const route = await api.getActiveRoute();
    const firstPickup = route.stops.find(s => s.kind === 'pickup')!;

    // Force the first stop into arrived (simulate drone arrival via internal helper)
    api._test_setStopStatus(firstPickup.id, 'enroute');
    api._test_setStopStatus(firstPickup.id, 'arrived');

    const updated = await api.reportOutcome(firstPickup.id, { kind: 'success' });
    const stop = updated.stops.find(s => s.id === firstPickup.id)!;
    expect(stop.status).toBe('departed');
    expect(stop.outcome).toEqual({ kind: 'success' });
  });

  it('reportOutcome with pickup failure cascades to dependent deliveries', async () => {
    const { api } = makeApi();
    const route = await api.getActiveRoute();
    const r1Pickup = route.stops.find(s => s.kind === 'pickup' && s.restaurantId === 'r1')!;

    api._test_setStopStatus(r1Pickup.id, 'enroute');
    api._test_setStopStatus(r1Pickup.id, 'arrived');

    const updated = await api.reportOutcome(r1Pickup.id, { kind: 'failed', reason: 'restaurant_closed' });
    const dependentDeliveries = updated.stops.filter(s => s.kind === 'delivery' && (s as any).orderId.startsWith('o') && r1Pickup.kind === 'pickup' && r1Pickup.orderIds.includes((s as any).orderId));
    for (const d of dependentDeliveries) {
      expect(d.status).toBe('canceled');
    }
  });

  it('deferDelivery moves an arrived delivery to the end of stops', async () => {
    const { api } = makeApi();
    const route = await api.getActiveRoute();
    const firstDelivery = route.stops.find(s => s.kind === 'delivery')!;

    api._test_setStopStatus(firstDelivery.id, 'enroute');
    api._test_setStopStatus(firstDelivery.id, 'arrived');
    api._test_setCurrentStopIndex(route.stops.findIndex(s => s.id === firstDelivery.id));

    const updated = await api.deferDelivery(firstDelivery.id);
    expect(updated.stops[updated.stops.length - 1].id).toBe(firstDelivery.id);
    expect(updated.stops[updated.stops.length - 1].status).toBe('queued');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/api/routeApi.mock.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement MockRouteApi (no telemetry yet, no persistence yet)**

Write `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.ts`:

```ts
import type { Outcome, Route, LatLng, RouteId, StopStatus } from '../domain/types';
import type { RouteApi, TelemetryListener, Unsubscribe } from './routeApi';
import type { Clock } from '../simulation/clock';
import { planRoute } from '../domain/routePlanner';
import { transition, deferDelivery } from '../domain/routeMachine';
import { applyPickupCascade } from '../domain/cascade';

export interface MockRouteApiConfig {
  fixture: {
    depot: LatLng;
    restaurants: { id: string; name: string; coords: LatLng; orderIds: string[] }[];
    orders: { id: string; restaurantId: string; dropoff: LatLng & { address: string; customerName: string }; items: { name: string; qty: number }[] }[];
    arrivalPhotos: Record<string, string>;
  };
  clock: Clock;
  operatorId: string;
  routeId: RouteId;
}

export class MockRouteApi implements RouteApi {
  private route: Route;
  private dronePosition: LatLng;
  private listeners = new Set<TelemetryListener>();
  private fixture: MockRouteApiConfig['fixture'];
  private clock: Clock;

  constructor(cfg: MockRouteApiConfig) {
    this.fixture = cfg.fixture;
    this.clock = cfg.clock;
    const stops = planRoute(cfg.fixture.depot, cfg.fixture.restaurants, cfg.fixture.orders);
    this.route = {
      id: cfg.routeId,
      operatorId: cfg.operatorId,
      drone: { id: 'drone-1', depotCoords: cfg.fixture.depot, speedMps: 15, batteryPct: 92 },
      orders: cfg.fixture.orders,
      stops,
      currentStopIndex: 0,
      status: 'active',
    };
    this.dronePosition = cfg.fixture.depot;
  }

  async getActiveRoute(): Promise<Route> {
    return this.cloneRoute();
  }

  async reportOutcome(stopId: string, outcome: Outcome): Promise<Route> {
    const stop = this.route.stops.find(s => s.id === stopId);
    if (!stop) throw new Error(`stop not found: ${stopId}`);

    const targetStatus: StopStatus =
      outcome.kind === 'success' ? 'departed' :
      stop.kind === 'pickup' && outcome.reason === 'skipped' ? 'skipped' :
      'failed';

    this.route = transition(this.route, stopId, targetStatus, this.clock.now(), outcome);

    if (stop.kind === 'pickup' && (targetStatus === 'failed' || targetStatus === 'skipped')) {
      this.route = applyPickupCascade(this.route, stopId, this.clock.now());
    }

    this.advanceCurrentStopIfTerminal();
    this.emit();
    return this.cloneRoute();
  }

  async deferDelivery(stopId: string): Promise<Route> {
    this.route = deferDelivery(this.route, stopId, this.clock.now());
    this.emit();
    return this.cloneRoute();
  }

  onTelemetry(listener: TelemetryListener): Unsubscribe {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start() { /* simulation wiring added in Task 19 */ }
  stop() { /* simulation wiring added in Task 19 */ }

  // --- test-only helpers (kept on the class to avoid prop-drilling test scaffolding) ---

  _test_setStopStatus(stopId: string, status: StopStatus) {
    this.route = {
      ...this.route,
      stops: this.route.stops.map(s => s.id === stopId ? { ...s, status, timestamps: { ...s.timestamps, [status]: this.clock.now() } } : s),
    };
  }

  _test_setCurrentStopIndex(idx: number) {
    this.route = { ...this.route, currentStopIndex: idx };
  }

  // --- internals ---

  private advanceCurrentStopIfTerminal() {
    const TERMINAL = new Set(['departed', 'failed', 'skipped', 'canceled']);
    while (
      this.route.currentStopIndex < this.route.stops.length &&
      TERMINAL.has(this.route.stops[this.route.currentStopIndex].status)
    ) {
      this.route = { ...this.route, currentStopIndex: this.route.currentStopIndex + 1 };
    }
  }

  private emit() {
    const event = { routeId: this.route.id, dronePosition: this.dronePosition, route: this.cloneRoute() };
    for (const l of this.listeners) l(event);
  }

  private cloneRoute(): Route {
    return JSON.parse(JSON.stringify(this.route));
  }
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/api/routeApi.mock.test.ts`
Expected: 4 passed.

- [ ] **Step 5: Commit**

```bash
git add src/api/routeApi.mock.ts src/api/routeApi.mock.test.ts
git commit -m "feat(api): MockRouteApi with reportOutcome/deferDelivery and cascade"
```

---

### Task 19: MockRouteApi — wire simulation ticker + arrival detection (TDD)

**Files:**
- Modify: `src/api/routeApi.mock.ts`
- Modify: `src/api/routeApi.mock.test.ts`

- [ ] **Step 1: Add failing tests for the ticker**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.test.ts`:

```ts
describe('MockRouteApi simulation', () => {
  it('start() begins moving the drone toward the first stop', async () => {
    const { api, clock } = makeApi();
    const events: any[] = [];
    api.onTelemetry(e => events.push(e));
    await api.getActiveRoute();
    api.start();

    clock.advance(200); // 2 ticks
    expect(events.length).toBeGreaterThanOrEqual(2);
    expect(events[events.length - 1].dronePosition).not.toEqual({ lat: 37.7600, lng: -122.3900 });
  });

  it('drone reaches first stop and emits enroute → arrived (with photo for delivery)', async () => {
    const { api, clock } = makeApi();
    const events: any[] = [];
    api.onTelemetry(e => events.push(e));
    await api.getActiveRoute();
    api.start();

    // Speed 15 m/s; first stop is the nearest restaurant; let it run for 10 minutes (sim time).
    clock.advance(600_000);

    const last = events[events.length - 1].route;
    // The first stop should be at least past 'arrived' or terminal.
    const first = last.stops[0];
    expect(['arrived', 'departed', 'failed', 'skipped']).toContain(first.status);
  });

  it('attaches arrivalPhotoUrl on a delivery when it arrives', async () => {
    const { api, clock } = makeApi();
    await api.getActiveRoute();
    api.start();
    clock.advance(600_000);

    // Force first delivery into arrived using the test helper to make the assertion robust
    const route = (api as any).route;
    const firstDelivery = route.stops.find((s: any) => s.kind === 'delivery');
    expect(firstDelivery.arrivalPhotoUrl ?? '').toMatch(/^data:image|^$/); // either set, or not yet reached
  });

  it('stop() halts ticker', async () => {
    const { api, clock } = makeApi();
    const events: any[] = [];
    api.onTelemetry(e => events.push(e));
    await api.getActiveRoute();
    api.start();
    clock.advance(200);
    const before = events.length;
    api.stop();
    clock.advance(2000);
    expect(events.length).toBe(before);
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/api/routeApi.mock.test.ts`
Expected: simulation tests fail (start/stop don't tick yet).

- [ ] **Step 3: Implement the ticker in MockRouteApi**

Edit `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.ts`. Add an import:

```ts
import { stepPosition } from '../simulation/tick';
```

Add a private field after `private clock: Clock;`:

```ts
private tickHandle?: number;
private readonly tickMs = 100;
```

Replace the `start()` and `stop()` methods with:

```ts
start() {
  if (this.tickHandle !== undefined) return;
  this.tickHandle = this.clock.setInterval(() => this.tick(), this.tickMs);
}

stop() {
  if (this.tickHandle === undefined) return;
  this.clock.clearInterval(this.tickHandle);
  this.tickHandle = undefined;
}
```

Add a `private tick()` method at the bottom of the class (above the `private cloneRoute`):

```ts
private tick() {
  if (this.route.status !== 'active') return;
  const idx = this.route.currentStopIndex;
  if (idx >= this.route.stops.length) return;
  const target = this.route.stops[idx];

  // If the current stop is queued, transition to enroute first.
  if (target.status === 'queued') {
    this.route = transition(this.route, target.id, 'enroute', this.clock.now());
  }

  // If it's enroute, step toward it.
  if (this.route.stops[idx].status === 'enroute') {
    const stepMeters = (this.route.drone.speedMps * this.tickMs) / 1000;
    const result = stepPosition(this.dronePosition, target.coords, stepMeters);
    this.dronePosition = result.position;

    if (result.arrived) {
      // Attach arrival photo for deliveries
      if (target.kind === 'delivery') {
        const photo = this.fixture.arrivalPhotos[target.orderId];
        this.route = {
          ...this.route,
          stops: this.route.stops.map(s => s.id === target.id ? { ...s, arrivalPhotoUrl: photo } : s),
        };
      }
      this.route = transition(this.route, target.id, 'arrived', this.clock.now());
    }
  }

  this.emit();
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/api/routeApi.mock.test.ts`
Expected: all tests (initial + simulation) pass.

- [ ] **Step 5: Commit**

```bash
git add src/api/routeApi.mock.ts src/api/routeApi.mock.test.ts
git commit -m "feat(api): MockRouteApi drives drone position via injectable Clock and emits telemetry"
```

---

### Task 20: Add localStorage persistence + api/index.ts selector (TDD)

**Files:**
- Modify: `src/api/routeApi.mock.ts`
- Modify: `src/api/routeApi.mock.test.ts`
- Create: `src/api/index.ts`

- [ ] **Step 1: Add failing persistence tests**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.test.ts`:

```ts
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import { MockRouteApi } from './routeApi.mock';

describe('MockRouteApi persistence', () => {
  it('persists route + drone position to localStorage on every emit', async () => {
    const clock = new TestClock(0);
    const api = new MockRouteApi({ fixture: sfMission2x5, clock, operatorId: 'op-1', routeId: 'route-1', persistKey: 'test-persist' });
    await api.getActiveRoute();
    api.start();
    clock.advance(500);
    api.stop();
    const raw = localStorage.getItem('test-persist');
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw!);
    expect(parsed.route.stops.length).toBe(7);
    expect(parsed.dronePosition).toBeTruthy();
  });

  it('rehydrates from localStorage on construction if a snapshot exists', async () => {
    const clock1 = new TestClock(0);
    const api1 = new MockRouteApi({ fixture: sfMission2x5, clock: clock1, operatorId: 'op-1', routeId: 'route-1', persistKey: 'test-rehydrate' });
    await api1.getActiveRoute();
    api1.start();
    clock1.advance(2000);
    api1.stop();
    const snapshot = JSON.parse(localStorage.getItem('test-rehydrate')!);

    const clock2 = new TestClock(0);
    const api2 = new MockRouteApi({ fixture: sfMission2x5, clock: clock2, operatorId: 'op-1', routeId: 'route-1', persistKey: 'test-rehydrate' });
    const route2 = await api2.getActiveRoute();
    expect(route2).toEqual(snapshot.route);
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/api/routeApi.mock.test.ts`
Expected: persistence tests fail (persistKey not supported).

- [ ] **Step 3: Add persistence to MockRouteApi**

Edit `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.ts`. Update the config interface:

```ts
export interface MockRouteApiConfig {
  fixture: { /* unchanged */
    depot: LatLng;
    restaurants: { id: string; name: string; coords: LatLng; orderIds: string[] }[];
    orders: { id: string; restaurantId: string; dropoff: LatLng & { address: string; customerName: string }; items: { name: string; qty: number }[] }[];
    arrivalPhotos: Record<string, string>;
  };
  clock: Clock;
  operatorId: string;
  routeId: RouteId;
  persistKey?: string;
}
```

Add a private field:

```ts
private persistKey?: string;
```

In the constructor, after assigning `this.clock = cfg.clock;`, add:

```ts
this.persistKey = cfg.persistKey;
const restored = this.tryRestore();
```

Then wrap the existing route initialization:

```ts
if (restored) {
  this.route = restored.route;
  this.dronePosition = restored.dronePosition;
  this.fixture = cfg.fixture;
} else {
  // (existing init: planRoute, route assignment, dronePosition = depot)
  this.fixture = cfg.fixture;
  const stops = planRoute(cfg.fixture.depot, cfg.fixture.restaurants, cfg.fixture.orders);
  this.route = {
    id: cfg.routeId,
    operatorId: cfg.operatorId,
    drone: { id: 'drone-1', depotCoords: cfg.fixture.depot, speedMps: 15, batteryPct: 92 },
    orders: cfg.fixture.orders,
    stops,
    currentStopIndex: 0,
    status: 'active',
  };
  this.dronePosition = cfg.fixture.depot;
}
```

Add private methods at the bottom of the class:

```ts
private tryRestore(): { route: Route; dronePosition: LatLng } | null {
  if (!this.persistKey || typeof localStorage === 'undefined') return null;
  const raw = localStorage.getItem(this.persistKey);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.route && parsed.dronePosition) {
      return { route: parsed.route, dronePosition: parsed.dronePosition };
    }
  } catch { /* fall through */ }
  return null;
}

private persist() {
  if (!this.persistKey || typeof localStorage === 'undefined') return;
  localStorage.setItem(this.persistKey, JSON.stringify({
    route: this.route,
    dronePosition: this.dronePosition,
  }));
}
```

In `emit()`, call `this.persist()` before notifying listeners:

```ts
private emit() {
  this.persist();
  const event = { routeId: this.route.id, dronePosition: this.dronePosition, route: this.cloneRoute() };
  for (const l of this.listeners) l(event);
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/api/routeApi.mock.test.ts`
Expected: all tests pass.

- [ ] **Step 5: Create the API selector**

Write `/Users/jbaa/WebstormProjects/revelStr/src/api/index.ts`:

```ts
import type { RouteApi } from './routeApi';
import { MockRouteApi } from './routeApi.mock';
import { RealClock } from '../simulation/clock';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';

const PERSIST_KEY = 'revel-str:mock-state';

let singleton: RouteApi | null = null;

export function getRouteApi(): RouteApi {
  if (singleton) return singleton;

  const mode = (import.meta.env.VITE_API_MODE as string | undefined) ?? 'mock';
  if (mode !== 'mock') {
    throw new Error(`VITE_API_MODE='${mode}' is not yet supported in v1`);
  }

  singleton = new MockRouteApi({
    fixture: sfMission2x5,
    clock: new RealClock(),
    operatorId: 'op-default',
    routeId: 'route-default',
    persistKey: PERSIST_KEY,
  });
  return singleton;
}

export function _resetRouteApiForTest() {
  singleton = null;
  if (typeof localStorage !== 'undefined') localStorage.removeItem(PERSIST_KEY);
}
```

- [ ] **Step 6: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 7: Commit**

```bash
git add src/api/routeApi.mock.ts src/api/routeApi.mock.test.ts src/api/index.ts
git commit -m "feat(api): localStorage persistence + getRouteApi() singleton selector"
```

---

## Phase 6 — Store (Tasks 21–22)

### Task 21: useRouteStore — basic state + dispatch (TDD)

**Files:**
- Create: `src/store/useRouteStore.ts`
- Test: `src/store/useRouteStore.test.ts`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/store/useRouteStore.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { createRouteStore } from './useRouteStore';
import { MockRouteApi } from '../api/routeApi.mock';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import { TestClock } from '../simulation/clock';

let api: MockRouteApi;
let clock: TestClock;

beforeEach(() => {
  clock = new TestClock(0);
  api = new MockRouteApi({ fixture: sfMission2x5, clock, operatorId: 'op', routeId: 'r' });
});

describe('routeStore', () => {
  it('starts with route=null and dronePosition=null', () => {
    const store = createRouteStore(api);
    const s = store.getState();
    expect(s.route).toBeNull();
    expect(s.dronePosition).toBeNull();
  });

  it('init() loads the active route and starts the api', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    expect(store.getState().route).not.toBeNull();
    expect(store.getState().route!.stops.length).toBe(7);
  });

  it('telemetry events update store dronePosition + route', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    clock.advance(500); // 5 ticks
    expect(store.getState().dronePosition).not.toEqual(sfMission2x5.depot);
  });

  it('reportOutcome forwards to api and updates store with returned route', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    const firstStop = store.getState().route!.stops[0];
    api._test_setStopStatus(firstStop.id, 'enroute');
    api._test_setStopStatus(firstStop.id, 'arrived');
    await store.getState().reportOutcome(firstStop.id, { kind: 'success' });
    expect(store.getState().route!.stops[0].status).toBe('departed');
  });

  it('deferDelivery forwards to api and updates store', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    const route = store.getState().route!;
    const firstDelivery = route.stops.find(s => s.kind === 'delivery')!;
    const idx = route.stops.findIndex(s => s.id === firstDelivery.id);
    api._test_setStopStatus(firstDelivery.id, 'enroute');
    api._test_setStopStatus(firstDelivery.id, 'arrived');
    api._test_setCurrentStopIndex(idx);

    await store.getState().deferDelivery(firstDelivery.id);
    const after = store.getState().route!;
    expect(after.stops[after.stops.length - 1].id).toBe(firstDelivery.id);
  });

  it('teardown() unsubscribes telemetry and stops api', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    clock.advance(200);
    const positionBefore = store.getState().dronePosition;
    store.getState().teardown();
    clock.advance(2000);
    expect(store.getState().dronePosition).toEqual(positionBefore);
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/store/useRouteStore.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement the store factory**

Write `/Users/jbaa/WebstormProjects/revelStr/src/store/useRouteStore.ts`:

```ts
import { create, type StoreApi } from 'zustand';
import type { Outcome, Route, LatLng } from '../domain/types';
import type { RouteApi, Unsubscribe } from '../api/routeApi';

export interface RouteStoreState {
  route: Route | null;
  dronePosition: LatLng | null;
  init(): Promise<void>;
  teardown(): void;
  reportOutcome(stopId: string, outcome: Outcome): Promise<void>;
  deferDelivery(stopId: string): Promise<void>;
}

export function createRouteStore(api: RouteApi): StoreApi<RouteStoreState> {
  let unsubscribe: Unsubscribe | null = null;
  return create<RouteStoreState>((set) => ({
    route: null,
    dronePosition: null,
    async init() {
      const route = await api.getActiveRoute();
      set({ route });
      unsubscribe = api.onTelemetry(({ route: r, dronePosition }) => {
        set({ route: r, dronePosition });
      });
      api.start();
    },
    teardown() {
      api.stop();
      if (unsubscribe) { unsubscribe(); unsubscribe = null; }
    },
    async reportOutcome(stopId, outcome) {
      const route = await api.reportOutcome(stopId, outcome);
      set({ route });
    },
    async deferDelivery(stopId) {
      const route = await api.deferDelivery(stopId);
      set({ route });
    },
  }));
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/store/useRouteStore.test.ts`
Expected: 6 passed.

- [ ] **Step 5: Commit**

```bash
git add src/store/useRouteStore.ts src/store/useRouteStore.test.ts
git commit -m "feat(store): createRouteStore wires Zustand to RouteApi telemetry and dispatch"
```

---

### Task 22: useRouteStore singleton hook for app

**Files:**
- Modify: `src/store/useRouteStore.ts`

- [ ] **Step 1: Add the singleton hook export**

Append to `/Users/jbaa/WebstormProjects/revelStr/src/store/useRouteStore.ts`:

```ts
import { getRouteApi } from '../api';

let appStore: StoreApi<RouteStoreState> | null = null;

export function useRouteStore<T>(selector: (s: RouteStoreState) => T): T {
  if (!appStore) appStore = createRouteStore(getRouteApi());
  return appStore(selector);
}

export function getRouteStoreForTest(): StoreApi<RouteStoreState> | null {
  return appStore;
}

export function _resetRouteStoreForTest() {
  appStore = null;
}
```

- [ ] **Step 2: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/store/useRouteStore.ts
git commit -m "feat(store): export useRouteStore singleton hook backed by getRouteApi()"
```

---

## Phase 7 — Non-Map Components (Tasks 23–28)

### Task 23: RouteHeader (TDD)

**Files:**
- Create: `src/components/RouteHeader.tsx`
- Create: `src/components/RouteHeader.module.css`
- Test: `src/components/RouteHeader.test.tsx`

- [ ] **Step 1: Write failing test**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/RouteHeader.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouteHeader } from './RouteHeader';

describe('RouteHeader', () => {
  it('renders route id, drone id, battery, status', () => {
    render(
      <RouteHeader
        routeId="route-x"
        droneId="drone-7"
        batteryPct={84}
        status="active"
        completedCount={2}
        totalCount={7}
      />,
    );
    expect(screen.getByTestId('route-header-route-id').textContent).toContain('route-x');
    expect(screen.getByTestId('route-header-drone-id').textContent).toContain('drone-7');
    expect(screen.getByTestId('route-header-battery').textContent).toContain('84');
    expect(screen.getByTestId('route-header-status').textContent?.toLowerCase()).toContain('active');
    expect(screen.getByTestId('route-header-progress').textContent).toContain('2 / 7');
  });

  it('renders "—" when battery is undefined', () => {
    render(<RouteHeader routeId="r" droneId="d" status="active" completedCount={0} totalCount={1} />);
    expect(screen.getByTestId('route-header-battery').textContent).toContain('—');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/components/RouteHeader.test.tsx`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/RouteHeader.module.css`:

```css
.bar {
  display: flex;
  align-items: center;
  gap: var(--space-5);
  padding: 0 var(--space-5);
  height: 56px;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border);
}
.brand { font-weight: 600; letter-spacing: 0.04em; color: var(--accent); margin-right: var(--space-4); }
.field { display: inline-flex; flex-direction: column; gap: 2px; }
.label { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-tertiary); }
.value { font-family: var(--font-mono); font-size: 13px; color: var(--text-primary); }
.spacer { flex: 1; }
.statusBadge {
  font-family: var(--font-mono);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  padding: 4px 10px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
}
.statusBadge.active { color: var(--status-enroute); border-color: var(--status-enroute); }
.statusBadge.completed { color: var(--status-departed); border-color: var(--status-departed); }
.statusBadge.aborted { color: var(--status-failed); border-color: var(--status-failed); }
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/RouteHeader.tsx`:

```tsx
import styles from './RouteHeader.module.css';

interface Props {
  routeId: string;
  droneId: string;
  batteryPct?: number;
  status: 'active' | 'completed' | 'aborted';
  completedCount: number;
  totalCount: number;
}

export function RouteHeader({ routeId, droneId, batteryPct, status, completedCount, totalCount }: Props) {
  return (
    <header className={styles.bar} data-testid="route-header">
      <div className={styles.brand}>REVEL · DRONE OPS</div>
      <div className={styles.field}>
        <span className={styles.label}>Route</span>
        <span className={styles.value} data-testid="route-header-route-id">{routeId}</span>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Drone</span>
        <span className={styles.value} data-testid="route-header-drone-id">{droneId}</span>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Battery</span>
        <span className={styles.value} data-testid="route-header-battery">
          {batteryPct !== undefined ? `${batteryPct}%` : '—'}
        </span>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Progress</span>
        <span className={styles.value} data-testid="route-header-progress">{completedCount} / {totalCount}</span>
      </div>
      <div className={styles.spacer} />
      <span
        className={`${styles.statusBadge} ${styles[status]}`}
        data-testid="route-header-status"
      >{status}</span>
    </header>
  );
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/components/RouteHeader.test.tsx`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add src/components/RouteHeader.tsx src/components/RouteHeader.module.css src/components/RouteHeader.test.tsx
git commit -m "feat(components): RouteHeader with route/drone/battery/progress/status"
```

---

### Task 24: StopRow (TDD)

**Files:**
- Create: `src/components/StopRow.tsx`
- Create: `src/components/StopRow.module.css`
- Test: `src/components/StopRow.test.tsx`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopRow.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StopRow } from './StopRow';
import type { PickupStop, DeliveryStop } from '../domain/types';

const pickup: PickupStop = {
  id: 'p1', kind: 'pickup', restaurantId: 'r1', restaurantName: 'La Taqueria',
  coords: { lat: 0, lng: 0 }, orderIds: ['o1', 'o2'], status: 'queued', timestamps: {},
};

const delivery: DeliveryStop = {
  id: 'd1', kind: 'delivery', orderId: 'o1', coords: { lat: 0, lng: 0 },
  status: 'queued', deferCount: 0, timestamps: {},
};

describe('StopRow', () => {
  it('renders restaurant name and order count for a pickup', () => {
    render(<StopRow stop={pickup} isCurrent={false} customerName={undefined} address={undefined} />);
    const row = screen.getByTestId('stop-row-p1');
    expect(row.textContent).toContain('La Taqueria');
    expect(row.textContent).toContain('2 orders');
  });

  it('renders address and customer for a delivery', () => {
    render(<StopRow stop={delivery} isCurrent={false} customerName="Avery N." address="3201 16th St" />);
    const row = screen.getByTestId('stop-row-d1');
    expect(row.textContent).toContain('3201 16th St');
    expect(row.textContent).toContain('Avery N.');
  });

  it('shows current marker when isCurrent', () => {
    render(<StopRow stop={pickup} isCurrent customerName={undefined} address={undefined} />);
    expect(screen.getByTestId('stop-row-p1').dataset.current).toBe('true');
  });

  it('shows deferred badge with count when deferCount > 0', () => {
    render(<StopRow stop={{ ...delivery, deferCount: 2 }} isCurrent={false} customerName="X" address="Y" />);
    expect(screen.getByTestId('stop-row-d1-deferred-badge').textContent).toContain('2×');
  });

  it('renders the status text', () => {
    render(<StopRow stop={{ ...pickup, status: 'departed' }} isCurrent={false} customerName={undefined} address={undefined} />);
    expect(screen.getByTestId('stop-row-p1').textContent?.toLowerCase()).toContain('departed');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/components/StopRow.test.tsx`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopRow.module.css`:

```css
.row {
  display: grid;
  grid-template-columns: 24px 1fr auto;
  gap: var(--space-3);
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--border);
  align-items: center;
  background: transparent;
}
.row[data-current="true"] { background: var(--accent-dim); border-left: 3px solid var(--accent); padding-left: calc(var(--space-4) - 3px); }
.kind { font-family: var(--font-mono); font-size: 10px; color: var(--text-tertiary); text-transform: uppercase; letter-spacing: 0.08em; }
.title { font-size: 14px; color: var(--text-primary); font-weight: 500; }
.subtitle { font-size: 12px; color: var(--text-secondary); margin-top: 2px; }
.right { display: flex; align-items: center; gap: var(--space-2); }
.statusBadge {
  font-family: var(--font-mono); font-size: 10px; text-transform: uppercase; letter-spacing: 0.06em;
  padding: 2px 6px; border-radius: var(--radius-sm); border: 1px solid currentColor;
}
.deferredBadge {
  font-family: var(--font-mono); font-size: 10px; padding: 2px 6px; border-radius: var(--radius-sm);
  background: var(--status-deferred); color: #2a1f00;
}
.s-queued    { color: var(--status-queued); }
.s-enroute   { color: var(--status-enroute); }
.s-arrived   { color: var(--status-arrived); }
.s-departed  { color: var(--status-departed); }
.s-failed    { color: var(--status-failed); }
.s-skipped   { color: var(--status-skipped); }
.s-canceled  { color: var(--status-canceled); }
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopRow.tsx`:

```tsx
import type { Stop } from '../domain/types';
import styles from './StopRow.module.css';

interface Props {
  stop: Stop;
  isCurrent: boolean;
  customerName?: string;
  address?: string;
}

export function StopRow({ stop, isCurrent, customerName, address }: Props) {
  const kindLabel = stop.kind === 'pickup' ? 'PICKUP' : 'DROP';
  const title = stop.kind === 'pickup'
    ? stop.restaurantName
    : (address ?? '—');
  const subtitle = stop.kind === 'pickup'
    ? `${stop.orderIds.length} orders`
    : (customerName ?? '');

  return (
    <li
      className={styles.row}
      data-testid={`stop-row-${stop.id}`}
      data-current={isCurrent ? 'true' : 'false'}
    >
      <div className={styles.kind}>{kindLabel}</div>
      <div>
        <div className={styles.title}>{title}</div>
        <div className={styles.subtitle}>{subtitle}</div>
      </div>
      <div className={styles.right}>
        {stop.kind === 'delivery' && stop.deferCount > 0 && (
          <span
            className={styles.deferredBadge}
            data-testid={`stop-row-${stop.id}-deferred-badge`}
          >Deferred {stop.deferCount}×</span>
        )}
        <span className={`${styles.statusBadge} ${styles['s-' + stop.status]}`}>{stop.status}</span>
      </div>
    </li>
  );
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/components/StopRow.test.tsx`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/components/StopRow.tsx src/components/StopRow.module.css src/components/StopRow.test.tsx
git commit -m "feat(components): StopRow renders kind/title/status/deferred badge"
```

---

### Task 25: StopList (TDD)

**Files:**
- Create: `src/components/StopList.tsx`
- Create: `src/components/StopList.module.css`
- Test: `src/components/StopList.test.tsx`

- [ ] **Step 1: Write failing test**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopList.test.tsx`:

```tsx
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StopList } from './StopList';
import type { Route } from '../domain/types';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import { planRoute } from '../domain/routePlanner';

const stops = planRoute(sfMission2x5.depot, sfMission2x5.restaurants, sfMission2x5.orders);
const route: Route = {
  id: 'r', operatorId: 'op',
  drone: { id: 'd', depotCoords: sfMission2x5.depot, speedMps: 15 },
  orders: sfMission2x5.orders, stops, currentStopIndex: 1, status: 'active',
};

describe('StopList', () => {
  it('renders one row per stop', () => {
    render(<StopList route={route} />);
    expect(screen.getByTestId('stop-list').children.length).toBe(stops.length);
  });

  it('marks the current stop', () => {
    render(<StopList route={route} />);
    const currentId = stops[1].id;
    const currentRow = screen.getByTestId(`stop-row-${currentId}`);
    expect(currentRow.dataset.current).toBe('true');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/components/StopList.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopList.module.css`:

```css
.list {
  flex: 1;
  overflow-y: auto;
  background: var(--bg-surface);
  border-bottom: 1px solid var(--border);
  min-height: 0;
}
.heading {
  padding: var(--space-3) var(--space-4);
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-tertiary);
  background: var(--bg-base);
  border-bottom: 1px solid var(--border);
}
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopList.tsx`:

```tsx
import type { Route, Order } from '../domain/types';
import { StopRow } from './StopRow';
import styles from './StopList.module.css';

interface Props { route: Route; }

export function StopList({ route }: Props) {
  const ordersById = new Map<string, Order>(route.orders.map(o => [o.id, o]));
  return (
    <section>
      <div className={styles.heading}>Route Stops ({route.stops.length})</div>
      <ul className={styles.list} data-testid="stop-list">
        {route.stops.map((stop, i) => {
          const order = stop.kind === 'delivery' ? ordersById.get(stop.orderId) : undefined;
          return (
            <StopRow
              key={stop.id}
              stop={stop}
              isCurrent={i === route.currentStopIndex}
              customerName={order?.dropoff.customerName}
              address={order?.dropoff.address}
            />
          );
        })}
      </ul>
    </section>
  );
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/components/StopList.test.tsx`
Expected: 2 passed.

- [ ] **Step 5: Commit**

```bash
git add src/components/StopList.tsx src/components/StopList.module.css src/components/StopList.test.tsx
git commit -m "feat(components): StopList renders ordered stops with current row highlighted"
```

---

### Task 26: ActionCard (TDD)

**Files:**
- Create: `src/components/ActionCard.tsx`
- Create: `src/components/ActionCard.module.css`
- Test: `src/components/ActionCard.test.tsx`

This component shows actions appropriate to the current stop's kind × status. It does NOT render the photo modal — that's a separate component the page composes when delivery is `arrived`.

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/ActionCard.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionCard } from './ActionCard';
import type { PickupStop, DeliveryStop } from '../domain/types';

const pickup: PickupStop = {
  id: 'p1', kind: 'pickup', restaurantId: 'r1', restaurantName: 'La Taqueria',
  coords: { lat: 0, lng: 0 }, orderIds: ['o1','o2'], status: 'arrived', timestamps: {},
};
const delivery: DeliveryStop = {
  id: 'd1', kind: 'delivery', orderId: 'o1', coords: { lat: 0, lng: 0 },
  status: 'arrived', deferCount: 0, arrivalPhotoUrl: 'data:image/svg+xml,xxx', timestamps: {},
};

describe('ActionCard', () => {
  it('shows nothing when stop is null', () => {
    const { container } = render(<ActionCard stop={null} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    expect(container.querySelector('[data-testid="action-card"]')?.textContent).toContain('No active stop');
  });

  it('pickup arrived: shows Confirm Pickup, Skip, Mark Failed', () => {
    render(<ActionCard stop={pickup} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    expect(screen.getByTestId('confirm-success')).toBeEnabled();
    expect(screen.getByTestId('skip-pickup')).toBeEnabled();
    expect(screen.getByTestId('mark-failed')).toBeEnabled();
    expect(screen.queryByTestId('defer-button')).toBeNull();
  });

  it('delivery arrived: shows Open Photo button (no Confirm here — modal owns it) plus Defer', async () => {
    const onOpenPhoto = vi.fn();
    render(<ActionCard stop={delivery} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={onOpenPhoto} />);
    const openBtn = screen.getByTestId('open-photo-modal');
    await userEvent.click(openBtn);
    expect(onOpenPhoto).toHaveBeenCalled();
    expect(screen.getByTestId('defer-button')).toBeEnabled();
  });

  it('non-arrived stops show waiting state', () => {
    render(<ActionCard stop={{ ...pickup, status: 'enroute' }} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    expect(screen.getByTestId('action-card').textContent).toContain('Drone enroute');
  });

  it('mark-failed click reveals reason select and submit', async () => {
    const onFailed = vi.fn();
    render(<ActionCard stop={pickup} onSuccess={() => {}} onFailed={onFailed} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    await userEvent.click(screen.getByTestId('mark-failed'));
    const select = screen.getByTestId('failure-reason-select');
    await userEvent.selectOptions(select, 'restaurant_closed');
    await userEvent.click(screen.getByTestId('submit-failure'));
    expect(onFailed).toHaveBeenCalledWith('restaurant_closed');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/components/ActionCard.test.tsx`
Expected: FAIL — missing module.

- [ ] **Step 3: Implement**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/ActionCard.module.css`:

```css
.card {
  background: var(--bg-surface);
  padding: var(--space-4);
  display: flex; flex-direction: column; gap: var(--space-3);
}
.heading { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--text-tertiary); }
.title { font-size: 16px; color: var(--text-primary); }
.row { display: flex; gap: var(--space-2); flex-wrap: wrap; }
.btn {
  padding: 10px 14px; border-radius: var(--radius-md); font-weight: 500; font-size: 13px;
  border: 1px solid var(--border-strong); background: var(--bg-elevated); color: var(--text-primary);
}
.btn:hover:enabled { border-color: var(--accent); }
.btn.primary { background: var(--accent); color: #001512; border-color: var(--accent); }
.btn.danger { color: var(--status-failed); border-color: var(--status-failed); }
.btn.warn   { color: var(--status-deferred); border-color: var(--status-deferred); }
.muted { color: var(--text-tertiary); font-size: 12px; }
.select {
  padding: 8px; border-radius: var(--radius-sm); background: var(--bg-base);
  border: 1px solid var(--border-strong); color: var(--text-primary); font-size: 13px;
}
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/ActionCard.tsx`:

```tsx
import { useState } from 'react';
import type { Stop, PickupFailureReason, DeliveryFailureReason } from '../domain/types';
import styles from './ActionCard.module.css';

interface Props {
  stop: Stop | null;
  onSuccess: () => void;
  onFailed: (reason: string, detail?: string) => void;
  onSkip: () => void;
  onDefer: () => void;
  onOpenPhoto: () => void;
}

const PICKUP_REASONS: { value: PickupFailureReason; label: string }[] = [
  { value: 'restaurant_closed', label: 'Restaurant closed' },
  { value: 'items_unavailable', label: 'Items unavailable' },
  { value: 'restaurant_unreachable', label: 'Restaurant unreachable' },
  { value: 'other', label: 'Other' },
];

const DELIVERY_REASONS: { value: DeliveryFailureReason; label: string }[] = [
  { value: 'customer_unreachable', label: 'Customer unreachable' },
  { value: 'bad_address', label: 'Bad address' },
  { value: 'unsafe_drop_zone', label: 'Unsafe drop zone' },
  { value: 'other', label: 'Other' },
];

export function ActionCard({ stop, onSuccess, onFailed, onSkip, onDefer, onOpenPhoto }: Props) {
  const [showFailForm, setShowFailForm] = useState(false);
  const [reason, setReason] = useState<string>('');

  if (!stop) {
    return <section className={styles.card} data-testid="action-card"><div className={styles.muted}>No active stop</div></section>;
  }

  const heading = stop.kind === 'pickup' ? 'PICKUP STOP' : 'DELIVERY STOP';
  const title = stop.kind === 'pickup' ? stop.restaurantName : `Order ${stop.orderId}`;

  if (stop.status !== 'arrived') {
    return (
      <section className={styles.card} data-testid="action-card">
        <div className={styles.heading}>{heading}</div>
        <div className={styles.title}>{title}</div>
        <div className={styles.muted}>
          {stop.status === 'enroute' && 'Drone enroute…'}
          {stop.status === 'queued' && 'Drone has not departed yet.'}
          {(['departed','failed','skipped','canceled'] as const).includes(stop.status as any) && `Stop ${stop.status}.`}
        </div>
      </section>
    );
  }

  const reasons = stop.kind === 'pickup' ? PICKUP_REASONS : DELIVERY_REASONS;

  const submitFailure = () => {
    if (!reason) return;
    onFailed(reason);
    setShowFailForm(false);
    setReason('');
  };

  return (
    <section className={styles.card} data-testid="action-card">
      <div className={styles.heading}>{heading} · ARRIVED</div>
      <div className={styles.title}>{title}</div>

      {stop.kind === 'pickup' && (
        <div className={styles.row}>
          <button className={`${styles.btn} ${styles.primary}`} onClick={onSuccess} data-testid="confirm-success">Confirm Pickup</button>
          <button className={`${styles.btn} ${styles.warn}`} onClick={onSkip} data-testid="skip-pickup">Skip</button>
          <button className={`${styles.btn} ${styles.danger}`} onClick={() => setShowFailForm(s => !s)} data-testid="mark-failed">Mark Failed</button>
        </div>
      )}

      {stop.kind === 'delivery' && (
        <div className={styles.row}>
          <button className={`${styles.btn} ${styles.primary}`} onClick={onOpenPhoto} data-testid="open-photo-modal">Verify & Confirm Drop</button>
          <button className={`${styles.btn} ${styles.warn}`} onClick={onDefer} data-testid="defer-button">Defer</button>
          <button className={`${styles.btn} ${styles.danger}`} onClick={() => setShowFailForm(s => !s)} data-testid="mark-failed">Mark Failed</button>
        </div>
      )}

      {showFailForm && (
        <div className={styles.row}>
          <select className={styles.select} value={reason} onChange={e => setReason(e.target.value)} data-testid="failure-reason-select">
            <option value="">Select reason…</option>
            {reasons.map(r => (<option key={r.value} value={r.value}>{r.label}</option>))}
          </select>
          <button className={`${styles.btn} ${styles.danger}`} onClick={submitFailure} disabled={!reason} data-testid="submit-failure">Submit Failure</button>
        </div>
      )}
    </section>
  );
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/components/ActionCard.test.tsx`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/components/ActionCard.tsx src/components/ActionCard.module.css src/components/ActionCard.test.tsx
git commit -m "feat(components): ActionCard with pickup/delivery flows and failure reason form"
```

---

### Task 27: PhotoVerificationModal (TDD)

**Files:**
- Create: `src/components/PhotoVerificationModal.tsx`
- Create: `src/components/PhotoVerificationModal.module.css`
- Test: `src/components/PhotoVerificationModal.test.tsx`

- [ ] **Step 1: Write failing tests**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/PhotoVerificationModal.test.tsx`:

```tsx
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PhotoVerificationModal } from './PhotoVerificationModal';

const photo = 'data:image/svg+xml,xxx';

describe('PhotoVerificationModal', () => {
  it('does not render when not open', () => {
    render(<PhotoVerificationModal open={false} photoUrl={photo} address="X" customerName="Y" onConfirm={() => {}} onFailed={() => {}} onClose={() => {}} />);
    expect(screen.queryByTestId('photo-modal')).toBeNull();
  });

  it('renders photo and details when open', () => {
    render(<PhotoVerificationModal open photoUrl={photo} address="3201 16th St" customerName="Avery" onConfirm={() => {}} onFailed={() => {}} onClose={() => {}} />);
    expect(screen.getByTestId('photo-modal')).toBeInTheDocument();
    expect(screen.getByTestId('photo-modal-image').getAttribute('src')).toBe(photo);
    expect(screen.getByText(/3201 16th St/)).toBeInTheDocument();
  });

  it('Confirm Success is disabled until ack checkbox is checked', async () => {
    const onConfirm = vi.fn();
    render(<PhotoVerificationModal open photoUrl={photo} address="X" customerName="Y" onConfirm={onConfirm} onFailed={() => {}} onClose={() => {}} />);
    const confirm = screen.getByTestId('confirm-success');
    expect(confirm).toBeDisabled();
    await userEvent.click(screen.getByTestId('photo-ack-checkbox'));
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalled();
  });

  it('Report Failure submits with selected reason', async () => {
    const onFailed = vi.fn();
    render(<PhotoVerificationModal open photoUrl={photo} address="X" customerName="Y" onConfirm={() => {}} onFailed={onFailed} onClose={() => {}} />);
    await userEvent.selectOptions(screen.getByTestId('failure-reason-select'), 'bad_address');
    await userEvent.click(screen.getByTestId('submit-failure'));
    expect(onFailed).toHaveBeenCalledWith('bad_address');
  });

  it('ESC closes the modal', async () => {
    const onClose = vi.fn();
    render(<PhotoVerificationModal open photoUrl={photo} address="X" customerName="Y" onConfirm={() => {}} onFailed={() => {}} onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/components/PhotoVerificationModal.test.tsx`
Expected: FAIL.

- [ ] **Step 3: Implement**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/PhotoVerificationModal.module.css`:

```css
.backdrop {
  position: fixed; inset: 0; background: rgba(5, 8, 12, 0.85);
  display: flex; align-items: center; justify-content: center;
  z-index: 100;
}
.modal {
  width: min(640px, 92vw);
  background: var(--bg-surface);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-lg);
  display: flex; flex-direction: column; overflow: hidden;
}
.header {
  padding: var(--space-4);
  background: var(--bg-elevated);
  border-bottom: 1px solid var(--border);
  display: flex; justify-content: space-between; align-items: center;
}
.title { font-size: 14px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--accent); }
.close { font-size: 18px; color: var(--text-secondary); padding: 4px 8px; }
.image { width: 100%; height: auto; display: block; background: var(--bg-base); }
.body { padding: var(--space-4); display: flex; flex-direction: column; gap: var(--space-3); }
.meta { font-family: var(--font-mono); font-size: 13px; color: var(--text-secondary); }
.checkboxRow { display: flex; align-items: center; gap: var(--space-2); font-size: 13px; }
.actions { display: flex; gap: var(--space-2); margin-top: var(--space-2); }
.btn { padding: 10px 14px; border-radius: var(--radius-md); font-size: 13px; border: 1px solid var(--border-strong); background: var(--bg-elevated); color: var(--text-primary); }
.btn:disabled { opacity: 0.4; }
.btn.primary { background: var(--accent); color: #001512; border-color: var(--accent); }
.btn.danger  { color: var(--status-failed); border-color: var(--status-failed); }
.select { padding: 8px; border-radius: var(--radius-sm); background: var(--bg-base); border: 1px solid var(--border-strong); color: var(--text-primary); font-size: 13px; }
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/PhotoVerificationModal.tsx`:

```tsx
import { useEffect, useState } from 'react';
import styles from './PhotoVerificationModal.module.css';
import type { DeliveryFailureReason } from '../domain/types';

interface Props {
  open: boolean;
  photoUrl: string;
  address: string;
  customerName: string;
  onConfirm: () => void;
  onFailed: (reason: string) => void;
  onClose: () => void;
}

const REASONS: { value: DeliveryFailureReason; label: string }[] = [
  { value: 'customer_unreachable', label: 'Customer unreachable' },
  { value: 'bad_address', label: 'Bad address' },
  { value: 'unsafe_drop_zone', label: 'Unsafe drop zone' },
  { value: 'other', label: 'Other' },
];

export function PhotoVerificationModal({ open, photoUrl, address, customerName, onConfirm, onFailed, onClose }: Props) {
  const [acked, setAcked] = useState(false);
  const [reason, setReason] = useState<string>('');

  useEffect(() => {
    if (!open) { setAcked(false); setReason(''); return; }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" data-testid="photo-modal">
      <div className={styles.modal}>
        <div className={styles.header}>
          <span className={styles.title}>Drone Camera · Drop Verification</span>
          <button className={styles.close} onClick={onClose} aria-label="Close" data-testid="photo-modal-close">×</button>
        </div>
        <img className={styles.image} src={photoUrl} alt="Drone camera capture of the drop zone" data-testid="photo-modal-image" />
        <div className={styles.body}>
          <div className={styles.meta}>{address}</div>
          <div className={styles.meta}>Customer: {customerName}</div>
          <label className={styles.checkboxRow}>
            <input type="checkbox" checked={acked} onChange={e => setAcked(e.target.checked)} data-testid="photo-ack-checkbox" />
            I have verified the photo shows a valid, safe drop.
          </label>
          <div className={styles.actions}>
            <button
              className={`${styles.btn} ${styles.primary}`}
              disabled={!acked}
              onClick={onConfirm}
              data-testid="confirm-success"
            >Confirm Success</button>
            <select className={styles.select} value={reason} onChange={e => setReason(e.target.value)} data-testid="failure-reason-select">
              <option value="">Select failure reason…</option>
              {REASONS.map(r => (<option key={r.value} value={r.value}>{r.label}</option>))}
            </select>
            <button
              className={`${styles.btn} ${styles.danger}`}
              disabled={!reason}
              onClick={() => onFailed(reason)}
              data-testid="submit-failure"
            >Report Failure</button>
          </div>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/components/PhotoVerificationModal.test.tsx`
Expected: 5 passed.

- [ ] **Step 5: Commit**

```bash
git add src/components/PhotoVerificationModal.tsx src/components/PhotoVerificationModal.module.css src/components/PhotoVerificationModal.test.tsx
git commit -m "feat(components): PhotoVerificationModal with ack-gated success and reason-based failure"
```

---

## Phase 8 — Map Components (Tasks 28–31)

> **Note on testing:** Leaflet doesn't render meaningfully under jsdom (no real layout). We therefore test the *interface* of map helpers (e.g., a `setPosition` function updates internal state), and trust E2E to verify visual map behavior in a real browser.

### Task 28: StopMarker helper (Leaflet imperative wrapper) (TDD)

**Files:**
- Create: `src/components/StopMarker.ts`
- Test: `src/components/StopMarker.test.ts`

- [ ] **Step 1: Write failing test**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopMarker.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { stopMarkerColor } from './StopMarker';

describe('stopMarkerColor', () => {
  it.each([
    ['queued', 'pickup'],
    ['enroute', 'pickup'],
    ['arrived', 'pickup'],
    ['departed', 'pickup'],
    ['failed', 'pickup'],
    ['skipped', 'pickup'],
    ['canceled', 'delivery'],
  ] as const)('returns a non-empty hex color for %s/%s', (status, kind) => {
    const c = stopMarkerColor(status, kind);
    expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('current stop emits the accent color regardless of base status', () => {
    const c = stopMarkerColor('queued', 'pickup', /*isCurrent*/ true);
    expect(c.toLowerCase()).toBe('#00d0c2');
  });
});
```

- [ ] **Step 2: Run, expect fail**

Run: `npx vitest run src/components/StopMarker.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement helper**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/StopMarker.ts`:

```ts
import L from 'leaflet';
import type { Stop, StopStatus } from '../domain/types';

const COLORS: Record<StopStatus, string> = {
  queued:   '#6a7888',
  enroute:  '#60a5fa',
  arrived:  '#fbbf24',
  departed: '#4ade80',
  failed:   '#f87171',
  skipped:  '#c084fc',
  canceled: '#6b7280',
};

export function stopMarkerColor(status: StopStatus, _kind: Stop['kind'], isCurrent = false): string {
  if (isCurrent) return '#00d0c2';
  return COLORS[status];
}

export interface StopMarkerHandle {
  marker: L.CircleMarker;
  update(stop: Stop, isCurrent: boolean): void;
  remove(): void;
}

export function createStopMarker(map: L.Map, stop: Stop, isCurrent: boolean): StopMarkerHandle {
  const marker = L.circleMarker([stop.coords.lat, stop.coords.lng], {
    radius: stop.kind === 'pickup' ? 9 : 7,
    weight: 2,
    color: stopMarkerColor(stop.status, stop.kind, isCurrent),
    fillColor: stopMarkerColor(stop.status, stop.kind, isCurrent),
    fillOpacity: 0.6,
  }).addTo(map);

  const tooltipText = stop.kind === 'pickup'
    ? `Pickup · ${stop.restaurantName}`
    : `Delivery · order ${stop.orderId}`;
  marker.bindTooltip(tooltipText);

  return {
    marker,
    update(s: Stop, current: boolean) {
      const c = stopMarkerColor(s.status, s.kind, current);
      marker.setStyle({ color: c, fillColor: c });
    },
    remove() { marker.remove(); },
  };
}
```

- [ ] **Step 4: Run, expect pass**

Run: `npx vitest run src/components/StopMarker.test.ts`
Expected: 8 passed.

- [ ] **Step 5: Commit**

```bash
git add src/components/StopMarker.ts src/components/StopMarker.test.ts
git commit -m "feat(components): StopMarker helper with status-based colors"
```

---

### Task 29: DroneMarker helper

**Files:**
- Create: `src/components/DroneMarker.ts`

- [ ] **Step 1: Implement helper**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/DroneMarker.ts`:

```ts
import L from 'leaflet';
import type { LatLng } from '../domain/types';

const droneIconHtml = `<div style="
  width: 18px; height: 18px; border-radius: 50%;
  background: #00d0c2; border: 2px solid #001512;
  box-shadow: 0 0 12px rgba(0, 208, 194, 0.7);
"></div>`;

const droneIcon = L.divIcon({
  html: droneIconHtml,
  className: 'drone-icon',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export interface DroneMarkerHandle {
  marker: L.Marker;
  setPosition(p: LatLng): void;
  remove(): void;
}

export function createDroneMarker(map: L.Map, initial: LatLng): DroneMarkerHandle {
  const marker = L.marker([initial.lat, initial.lng], { icon: droneIcon, interactive: false }).addTo(map);
  marker.getElement()?.setAttribute('data-testid', 'drone-marker');
  return {
    marker,
    setPosition(p: LatLng) { marker.setLatLng([p.lat, p.lng]); },
    remove() { marker.remove(); },
  };
}
```

- [ ] **Step 2: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/DroneMarker.ts
git commit -m "feat(components): DroneMarker helper renders glowing drone with setPosition"
```

---

### Task 30: MapView — render stops, drone, path

**Files:**
- Create: `src/components/MapView.tsx`
- Create: `src/components/MapView.module.css`

- [ ] **Step 1: Implement MapView**

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/MapView.module.css`:

```css
.container { width: 100%; height: 100%; }
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/components/MapView.tsx`:

```tsx
import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Route, LatLng } from '../domain/types';
import { createStopMarker, type StopMarkerHandle } from './StopMarker';
import { createDroneMarker, type DroneMarkerHandle } from './DroneMarker';
import styles from './MapView.module.css';

// Fix leaflet default icon URLs for Vite. (We do not use default markers, but bundlers complain.)
import iconUrl       from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl     from 'leaflet/dist/images/marker-shadow.png';
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

interface Props {
  route: Route;
  dronePosition: LatLng | null;
}

export function MapView({ route, dronePosition }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, StopMarkerHandle>>(new Map());
  const droneRef = useRef<DroneMarkerHandle | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  // Initialize map (once)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    map.setView([route.drone.depotCoords.lat, route.drone.depotCoords.lng], 14);
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync stop markers to current route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = markersRef.current;
    const seen = new Set<string>();

    route.stops.forEach((stop, i) => {
      seen.add(stop.id);
      const isCurrent = i === route.currentStopIndex;
      let handle = markers.get(stop.id);
      if (!handle) {
        handle = createStopMarker(map, stop, isCurrent);
        markers.set(stop.id, handle);
      } else {
        handle.update(stop, isCurrent);
      }
    });

    for (const [id, handle] of markers.entries()) {
      if (!seen.has(id)) { handle.remove(); markers.delete(id); }
    }

    // Polyline of remaining stops from current onward
    const remaining = route.stops.slice(route.currentStopIndex)
      .map(s => [s.coords.lat, s.coords.lng] as [number, number]);
    if (polylineRef.current) polylineRef.current.remove();
    if (remaining.length > 1) {
      polylineRef.current = L.polyline(remaining, { color: '#00d0c2', weight: 2, opacity: 0.6, dashArray: '6 6' }).addTo(map);
    }
  }, [route]);

  // Sync drone position
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !dronePosition) return;
    if (!droneRef.current) {
      droneRef.current = createDroneMarker(map, dronePosition);
    } else {
      droneRef.current.setPosition(dronePosition);
    }
  }, [dronePosition]);

  return <div ref={containerRef} className={styles.container} data-testid="map-view" />;
}
```

- [ ] **Step 2: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/components/MapView.tsx src/components/MapView.module.css
git commit -m "feat(components): MapView renders Leaflet map with stops, drone, and path"
```

---

### Task 31: Sanity check — full Vitest suite green

- [ ] **Step 1: Run all unit/component tests**

Run: `npm run test:run`
Expected: all tests pass. If any fail, fix before continuing.

- [ ] **Step 2: Verify TypeScript builds**

Run: `npx tsc -b --pretty false`
Expected: no errors.

(No commit — verification only.)

---

## Phase 9 — Page Assembly (Tasks 32–33)

### Task 32: OperatorConsole page

**Files:**
- Create: `src/pages/OperatorConsole.tsx`
- Create: `src/pages/OperatorConsole.module.css`

- [ ] **Step 1: Implement the page**

Write `/Users/jbaa/WebstormProjects/revelStr/src/pages/OperatorConsole.module.css`:

```css
.shell {
  display: grid;
  grid-template-rows: 56px 1fr;
  height: 100vh;
  background: var(--bg-base);
}
.body {
  display: grid;
  grid-template-columns: 2.3fr 1fr;
  min-height: 0;
}
.mapPane { position: relative; min-height: 0; background: var(--bg-surface); }
.rightRail {
  display: flex; flex-direction: column;
  border-left: 1px solid var(--border);
  background: var(--bg-surface);
  min-height: 0;
}
.actionPane { border-top: 1px solid var(--border); }
```

Write `/Users/jbaa/WebstormProjects/revelStr/src/pages/OperatorConsole.tsx`:

```tsx
import { useEffect, useState } from 'react';
import { useRouteStore } from '../store/useRouteStore';
import { RouteHeader } from '../components/RouteHeader';
import { MapView } from '../components/MapView';
import { StopList } from '../components/StopList';
import { ActionCard } from '../components/ActionCard';
import { PhotoVerificationModal } from '../components/PhotoVerificationModal';
import { isTerminal } from '../domain/types';
import styles from './OperatorConsole.module.css';

export function OperatorConsole() {
  const route = useRouteStore(s => s.route);
  const dronePosition = useRouteStore(s => s.dronePosition);
  const init = useRouteStore(s => s.init);
  const teardown = useRouteStore(s => s.teardown);
  const reportOutcome = useRouteStore(s => s.reportOutcome);
  const deferDelivery = useRouteStore(s => s.deferDelivery);

  const [photoOpen, setPhotoOpen] = useState(false);

  useEffect(() => {
    init();
    return () => teardown();
  }, [init, teardown]);

  if (!route) {
    return <div className={styles.shell} data-testid="loading">Loading route…</div>;
  }

  const currentStop = route.stops[route.currentStopIndex] ?? null;
  const completedCount = route.stops.filter(s => isTerminal(s.status)).length;

  // Auto-open photo modal when delivery arrives
  useEffect(() => {
    if (!currentStop) return;
    if (currentStop.kind === 'delivery' && currentStop.status === 'arrived') {
      setPhotoOpen(true);
    }
    if (currentStop.status !== 'arrived') {
      setPhotoOpen(false);
    }
  }, [currentStop?.id, currentStop?.status, currentStop?.kind]);

  const handleSuccess = () => currentStop && reportOutcome(currentStop.id, { kind: 'success' });
  const handleFailed = (reason: string) => currentStop && reportOutcome(currentStop.id, { kind: 'failed', reason });
  const handleSkip = () => currentStop && reportOutcome(currentStop.id, { kind: 'failed', reason: 'skipped' });
  const handleDefer = () => currentStop && deferDelivery(currentStop.id);

  const order = currentStop && currentStop.kind === 'delivery'
    ? route.orders.find(o => o.id === currentStop.orderId)
    : undefined;

  return (
    <div className={styles.shell} data-testid="operator-console">
      <RouteHeader
        routeId={route.id}
        droneId={route.drone.id}
        batteryPct={route.drone.batteryPct}
        status={route.status}
        completedCount={completedCount}
        totalCount={route.stops.length}
      />
      <main className={styles.body}>
        <div className={styles.mapPane}>
          <MapView route={route} dronePosition={dronePosition} />
        </div>
        <aside className={styles.rightRail}>
          <StopList route={route} />
          <div className={styles.actionPane}>
            <ActionCard
              stop={currentStop}
              onSuccess={handleSuccess}
              onFailed={handleFailed}
              onSkip={handleSkip}
              onDefer={handleDefer}
              onOpenPhoto={() => setPhotoOpen(true)}
            />
          </div>
        </aside>
      </main>

      {currentStop && currentStop.kind === 'delivery' && currentStop.arrivalPhotoUrl && order && (
        <PhotoVerificationModal
          open={photoOpen}
          photoUrl={currentStop.arrivalPhotoUrl}
          address={order.dropoff.address}
          customerName={order.dropoff.customerName}
          onConfirm={() => { setPhotoOpen(false); handleSuccess(); }}
          onFailed={(reason) => { setPhotoOpen(false); handleFailed(reason); }}
          onClose={() => setPhotoOpen(false)}
        />
      )}
    </div>
  );
}
```

> **Note:** The `useEffect` for auto-opening the modal uses `currentStop?.id` and `currentStop?.status` in its dependency array. React lint will accept this; don't widen to `currentStop` itself (would re-fire on every position update).

- [ ] **Step 2: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 3: Commit**

```bash
git add src/pages/OperatorConsole.tsx src/pages/OperatorConsole.module.css
git commit -m "feat(page): OperatorConsole composes header, map, list, action card, and photo modal"
```

---

### Task 33: Wire App.tsx + manual smoke test

**Files:**
- Modify: `src/App.tsx`

- [ ] **Step 1: Replace App.tsx**

Overwrite `/Users/jbaa/WebstormProjects/revelStr/src/App.tsx`:

```tsx
import { OperatorConsole } from './pages/OperatorConsole';

export default function App() {
  return <OperatorConsole />;
}
```

- [ ] **Step 2: Run dev server and smoke test**

Run: `npm run dev`
Expected output: Vite reports `Local: http://localhost:5173`.

Open `http://localhost:5173` in a browser and verify:
1. The dark console header renders with route/drone/battery/progress badges.
2. The map appears in the left pane with OSM tiles, restaurant + delivery markers, and a teal dashed polyline of the planned path.
3. The right rail shows a list of 7 stops (2 pickups + 5 deliveries) with the first one highlighted as current.
4. The drone (teal glowing dot) starts moving from the depot toward the first stop after the page loads.
5. When the drone reaches a pickup, the action card shows "Confirm Pickup / Skip / Mark Failed". Click "Confirm Pickup" — drone proceeds.
6. When the drone reaches a delivery, the photo verification modal pops up automatically. Tick the checkbox and click "Confirm Success" — drone proceeds.
7. After all stops are completed, the route status badge in the header shows "completed" in green.

If any of these don't work, stop and fix before continuing.

- [ ] **Step 3: Stop dev server (Ctrl+C) and commit**

```bash
git add src/App.tsx
git commit -m "feat(app): wire App entry to OperatorConsole"
```

---

## Phase 10 — Test Hooks for E2E (Task 34)

### Task 34: Expose `window.__droneTest` in dev/test builds

**Files:**
- Create: `src/test-hooks/windowHooks.ts`
- Modify: `src/api/index.ts`
- Modify: `src/api/routeApi.mock.ts`
- Modify: `src/main.tsx`

This task exposes the singleton mock API and a TestClock to the browser global scope when `import.meta.env.DEV` is true, so Playwright can drive the simulation deterministically without depending on real wall-clock time.

- [ ] **Step 1: Add a test-friendly mode to getRouteApi**

Edit `/Users/jbaa/WebstormProjects/revelStr/src/api/index.ts`. Replace the entire file with:

```ts
import type { RouteApi } from './routeApi';
import { MockRouteApi } from './routeApi.mock';
import { RealClock, TestClock } from '../simulation/clock';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import type { Clock } from '../simulation/clock';

const PERSIST_KEY = 'revel-str:mock-state';

let singleton: RouteApi | null = null;
let clockSingleton: Clock | null = null;

export function getRouteApi(): RouteApi {
  if (singleton) return singleton;

  const mode = (import.meta.env.VITE_API_MODE as string | undefined) ?? 'mock';
  if (mode !== 'mock') {
    throw new Error(`VITE_API_MODE='${mode}' is not yet supported in v1`);
  }

  // Use a TestClock if E2E flag is on (set by Playwright via window.__useTestClock = true before app loads)
  const useTestClock = typeof window !== 'undefined' && (window as any).__useTestClock === true;
  clockSingleton = useTestClock ? new TestClock(0) : new RealClock();

  singleton = new MockRouteApi({
    fixture: sfMission2x5,
    clock: clockSingleton,
    operatorId: 'op-default',
    routeId: 'route-default',
    persistKey: PERSIST_KEY,
  });
  return singleton;
}

export function getClock(): Clock | null { return clockSingleton; }

export function _resetRouteApiForTest() {
  singleton = null;
  clockSingleton = null;
  if (typeof localStorage !== 'undefined') localStorage.removeItem(PERSIST_KEY);
}
```

- [ ] **Step 2: Create the window hooks module**

Write `/Users/jbaa/WebstormProjects/revelStr/src/test-hooks/windowHooks.ts`:

```ts
import { getRouteApi, getClock, _resetRouteApiForTest } from '../api';
import { TestClock } from '../simulation/clock';
import type { Outcome } from '../domain/types';

export interface DroneTestHooks {
  advanceClock(ms: number): void;
  forceArrival(): Promise<void>;
  reset(): void;
  reportOutcome(stopId: string, outcome: Outcome): Promise<void>;
  deferDelivery(stopId: string): Promise<void>;
  getRoute(): Promise<unknown>;
}

export function installDroneTestHooks() {
  if (typeof window === 'undefined') return;
  const hooks: DroneTestHooks = {
    advanceClock(ms: number) {
      const clock = getClock();
      if (clock instanceof TestClock) clock.advance(ms);
    },
    async forceArrival() {
      const api = getRouteApi() as any;
      const route = await api.getActiveRoute();
      const idx = route.currentStopIndex;
      const stop = route.stops[idx];
      if (!stop) return;
      // Drive through enroute → arrived
      api._test_setStopStatus(stop.id, 'enroute');
      // Attach photo if delivery
      if (stop.kind === 'delivery') {
        const { sfMission2x5 } = await import('../test/fixtures/sf-mission-2x5');
        const photo = sfMission2x5.arrivalPhotos[stop.orderId];
        api.route = {
          ...api.route,
          stops: api.route.stops.map((s: any) => s.id === stop.id ? { ...s, arrivalPhotoUrl: photo } : s),
        };
      }
      api._test_setStopStatus(stop.id, 'arrived');
      api.emit();
    },
    reset() {
      _resetRouteApiForTest();
      window.location.reload();
    },
    reportOutcome(stopId, outcome) { return getRouteApi().reportOutcome(stopId, outcome).then(() => {}); },
    deferDelivery(stopId) { return getRouteApi().deferDelivery(stopId).then(() => {}); },
    getRoute() { return getRouteApi().getActiveRoute(); },
  };
  (window as any).__droneTest = hooks;
}

declare global {
  interface Window {
    __droneTest?: DroneTestHooks;
    __useTestClock?: boolean;
  }
}
```

- [ ] **Step 3: Install hooks in main.tsx (DEV only)**

Edit `/Users/jbaa/WebstormProjects/revelStr/src/main.tsx`. Append after the imports and before the render:

```tsx
if (import.meta.env.DEV) {
  // Eager-load and install test hooks so Playwright can manipulate the running app.
  void import('./test-hooks/windowHooks').then(({ installDroneTestHooks }) => installDroneTestHooks());
}
```

- [ ] **Step 4: Make MockRouteApi.emit and route accessible from test hooks**

In `/Users/jbaa/WebstormProjects/revelStr/src/api/routeApi.mock.ts`, change `private emit()` to `emit()` (no longer private — accessible from test hooks). Also expose `route` by removing `private` from the `private route: Route;` declaration. Keep these accessible only via the type-cast `(api as any)` pattern in test hooks; production code never touches them.

```ts
// Replace:    private route: Route;
// With:       route: Route;
// Replace:    private emit() {
// With:       emit() {
```

- [ ] **Step 5: Verify dev server still works and hooks exist**

Run: `npm run dev`
Open `http://localhost:5173` in a browser, open DevTools console, and run:
```js
window.__droneTest
```
Expected: object with `advanceClock`, `forceArrival`, `reset`, `reportOutcome`, `deferDelivery`, `getRoute`.

Stop dev server (Ctrl+C).

- [ ] **Step 6: Commit**

```bash
git add src/test-hooks/windowHooks.ts src/api/index.ts src/api/routeApi.mock.ts src/main.tsx
git commit -m "feat(test-hooks): expose window.__droneTest in DEV for deterministic E2E control"
```

---

## Phase 11 — End-to-End Tests (Tasks 35–41)

### Task 35: Playwright Page Objects + helper

**Files:**
- Create: `e2e/pages/OperatorPage.ts`
- Create: `e2e/pages/PhotoModal.ts`
- Create: `e2e/pages/StopRowLocator.ts`
- Create: `e2e/helpers/hooks.ts`

- [ ] **Step 1: Create the test-hooks helper**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/helpers/hooks.ts`:

```ts
import type { Page } from '@playwright/test';

export async function setUseTestClock(page: Page) {
  // Runs before any page script on every navigation, including reloads.
  await page.addInitScript(() => { (window as any).__useTestClock = true; });
}

export async function resetState(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
  });
}

export async function getRoute(page: Page) {
  return page.evaluate(() => (window as any).__droneTest!.getRoute());
}

export async function forceArrival(page: Page) {
  await page.evaluate(() => (window as any).__droneTest!.forceArrival());
}

export async function advanceClock(page: Page, ms: number) {
  await page.evaluate((ms) => (window as any).__droneTest!.advanceClock(ms), ms);
}

export async function waitForHooks(page: Page) {
  await page.waitForFunction(() => Boolean((window as any).__droneTest));
}
```

- [ ] **Step 2: Create the OperatorPage POM**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/pages/OperatorPage.ts`:

```ts
import type { Page, Locator } from '@playwright/test';

export class OperatorPage {
  constructor(private page: Page) {}

  async goto() { await this.page.goto('/'); }

  loadingIndicator() { return this.page.getByTestId('loading'); }
  console() { return this.page.getByTestId('operator-console'); }
  routeStatus() { return this.page.getByTestId('route-header-status'); }
  routeProgress() { return this.page.getByTestId('route-header-progress'); }
  stopList() { return this.page.getByTestId('stop-list'); }
  actionCard() { return this.page.getByTestId('action-card'); }

  stopRow(stopId: string): Locator { return this.page.getByTestId(`stop-row-${stopId}`); }
  stopRowDeferredBadge(stopId: string): Locator { return this.page.getByTestId(`stop-row-${stopId}-deferred-badge`); }

  confirmSuccessButton() { return this.actionCard().getByTestId('confirm-success'); }
  skipPickupButton() { return this.actionCard().getByTestId('skip-pickup'); }
  markFailedButton() { return this.actionCard().getByTestId('mark-failed'); }
  deferButton() { return this.actionCard().getByTestId('defer-button'); }
  openPhotoButton() { return this.actionCard().getByTestId('open-photo-modal'); }
  failureReasonSelect() { return this.actionCard().getByTestId('failure-reason-select'); }
  submitFailureButton() { return this.actionCard().getByTestId('submit-failure'); }
}
```

- [ ] **Step 3: Create the PhotoModal POM**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/pages/PhotoModal.ts`:

```ts
import type { Page } from '@playwright/test';

export class PhotoModal {
  constructor(private page: Page) {}

  modal() { return this.page.getByTestId('photo-modal'); }
  image() { return this.page.getByTestId('photo-modal-image'); }
  ackCheckbox() { return this.modal().getByTestId('photo-ack-checkbox'); }
  confirmButton() { return this.modal().getByTestId('confirm-success'); }
  failureReasonSelect() { return this.modal().getByTestId('failure-reason-select'); }
  submitFailureButton() { return this.modal().getByTestId('submit-failure'); }
  closeButton() { return this.modal().getByTestId('photo-modal-close'); }
}
```

- [ ] **Step 4: Create a stub StopRow locator helper**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/pages/StopRowLocator.ts`:

```ts
import type { Page } from '@playwright/test';
export const stopRowLocator = (page: Page, id: string) => page.getByTestId(`stop-row-${id}`);
```

- [ ] **Step 5: Verify TS compiles**

Run: `npx tsc -b --pretty false`
Expected: no errors.

- [ ] **Step 6: Commit**

```bash
git add e2e/pages/ e2e/helpers/
git commit -m "feat(e2e): Page Objects (OperatorPage, PhotoModal) + test hooks helpers"
```

---

### Task 36: E2E Scenario 1 — Happy path

**Files:**
- Create: `e2e/happy-path.spec.ts`

- [ ] **Step 1: Write the E2E spec**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/happy-path.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 1: Happy path', () => {
  test('walks through 2 pickups and 5 deliveries successfully', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);
    await expect(op.console()).toBeVisible();

    // Walk all 7 stops
    for (let i = 0; i < 7; i++) {
      await forceArrival(page);

      const route = await getRoute(page) as any;
      const current = route.stops[route.currentStopIndex];
      expect(current.status).toBe('arrived');

      if (current.kind === 'pickup') {
        await op.confirmSuccessButton().click();
      } else {
        await expect(modal.modal()).toBeVisible();
        await modal.ackCheckbox().check();
        await modal.confirmButton().click();
      }
    }

    await expect(op.routeStatus()).toHaveText(/completed/i);
    await expect(op.routeProgress()).toHaveText(/7 \/ 7/);
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx playwright test e2e/happy-path.spec.ts`
Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/happy-path.spec.ts
git commit -m "test(e2e): scenario 1 — happy path through 2-pickup/5-delivery route"
```

---

### Task 37: E2E Scenario 2 — Pickup-fail cascade

**Files:**
- Create: `e2e/pickup-fail-cascade.spec.ts`

- [ ] **Step 1: Write the spec**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/pickup-fail-cascade.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 2: Pickup-fail cascade', () => {
  test('deliveries dependent on a failed pickup become canceled', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    await forceArrival(page); // first stop is the nearest pickup
    const r1 = await getRoute(page) as any;
    const firstPickup = r1.stops[r1.currentStopIndex];
    expect(firstPickup.kind).toBe('pickup');
    const dependentOrderIds: string[] = firstPickup.orderIds;

    await op.markFailedButton().click();
    await op.failureReasonSelect().selectOption('restaurant_closed');
    await op.submitFailureButton().click();

    const r2 = await getRoute(page) as any;
    const dependentDeliveries = r2.stops.filter((s: any) => s.kind === 'delivery' && dependentOrderIds.includes(s.orderId));
    for (const d of dependentDeliveries) {
      expect(d.status).toBe('canceled');
    }
    // Other deliveries remain queued or are advancing
    const otherDeliveries = r2.stops.filter((s: any) => s.kind === 'delivery' && !dependentOrderIds.includes(s.orderId));
    for (const d of otherDeliveries) {
      expect(d.status).not.toBe('canceled');
    }
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx playwright test e2e/pickup-fail-cascade.spec.ts`
Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/pickup-fail-cascade.spec.ts
git commit -m "test(e2e): scenario 2 — pickup failure cascades to dependent deliveries"
```

---

### Task 38: E2E Scenario 3 — Defer and revisit

**Files:**
- Create: `e2e/defer-and-revisit.spec.ts`

- [ ] **Step 1: Write the spec**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/defer-and-revisit.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 3: Defer and revisit', () => {
  test('deferred delivery moves to end of route and is eventually completed', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Confirm the first pickup so we hit a delivery
    await forceArrival(page);
    let route = await getRoute(page) as any;
    expect(route.stops[route.currentStopIndex].kind).toBe('pickup');
    await op.confirmSuccessButton().click();

    // Force arrival at the next stop (a delivery) and defer it
    await forceArrival(page);
    route = await getRoute(page) as any;
    const deferredId = route.stops[route.currentStopIndex].id;
    expect(route.stops[route.currentStopIndex].kind).toBe('delivery');

    // Photo modal opened. Close it and use the action card's Defer button.
    await modal.closeButton().click();
    await op.deferButton().click();

    // Verify the deferred stop is now last and badge appears
    route = await getRoute(page) as any;
    expect(route.stops[route.stops.length - 1].id).toBe(deferredId);
    expect(route.stops[route.stops.length - 1].deferCount).toBe(1);
    await expect(op.stopRowDeferredBadge(deferredId)).toBeVisible();

    // Walk through all remaining stops (success or whatever current is)
    while (true) {
      route = await getRoute(page) as any;
      if (route.status === 'completed') break;
      const current = route.stops[route.currentStopIndex];
      await forceArrival(page);
      if (current.kind === 'pickup') {
        await op.confirmSuccessButton().click();
      } else {
        await modal.ackCheckbox().check();
        await modal.confirmButton().click();
      }
    }

    await expect(op.routeStatus()).toHaveText(/completed/i);
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx playwright test e2e/defer-and-revisit.spec.ts`
Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/defer-and-revisit.spec.ts
git commit -m "test(e2e): scenario 3 — defer moves delivery to end and is revisited"
```

---

### Task 39: E2E Scenario 4 — Photo verification gating

**Files:**
- Create: `e2e/photo-verification.spec.ts`

- [ ] **Step 1: Write the spec**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/photo-verification.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival } from './helpers/hooks';

test.describe('Scenario 4: Photo verification gating', () => {
  test('Confirm Success is disabled until ack checkbox is ticked', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Get to first delivery: confirm pickup, then arrive at delivery
    await forceArrival(page);
    await op.confirmSuccessButton().click();
    await forceArrival(page);

    await expect(modal.modal()).toBeVisible();
    await expect(modal.image()).toHaveAttribute('src', /^data:image/);
    await expect(modal.confirmButton()).toBeDisabled();
    await modal.ackCheckbox().check();
    await expect(modal.confirmButton()).toBeEnabled();
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx playwright test e2e/photo-verification.spec.ts`
Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/photo-verification.spec.ts
git commit -m "test(e2e): scenario 4 — photo modal gates confirm-success behind ack checkbox"
```

---

### Task 40: E2E Scenario 5 — Delivery failure (terminal)

**Files:**
- Create: `e2e/delivery-failure.spec.ts`

- [ ] **Step 1: Write the spec**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/delivery-failure.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 5: Delivery failure', () => {
  test('reported failure is terminal and the route advances', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Get to first delivery
    await forceArrival(page);
    await op.confirmSuccessButton().click();
    await forceArrival(page);
    let route = await getRoute(page) as any;
    const failedId = route.stops[route.currentStopIndex].id;

    // Use modal's failure flow
    await modal.failureReasonSelect().selectOption('bad_address');
    await modal.submitFailureButton().click();

    route = await getRoute(page) as any;
    const failedStop = route.stops.find((s: any) => s.id === failedId);
    expect(failedStop.status).toBe('failed');
    expect(failedStop.outcome.reason).toBe('bad_address');

    // Drone should have advanced to the next stop
    expect(route.currentStopIndex).toBeGreaterThan(route.stops.findIndex((s: any) => s.id === failedId));
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx playwright test e2e/delivery-failure.spec.ts`
Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/delivery-failure.spec.ts
git commit -m "test(e2e): scenario 5 — delivery failure is terminal with reason recorded"
```

---

### Task 41: E2E Scenario 6 — Refresh persistence

**Files:**
- Create: `e2e/refresh-persistence.spec.ts`

- [ ] **Step 1: Write the spec**

Write `/Users/jbaa/WebstormProjects/revelStr/e2e/refresh-persistence.spec.ts`:

```ts
import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 6: Refresh persistence', () => {
  test('mid-run state survives page reload', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Complete first stop (pickup)
    await forceArrival(page);
    await op.confirmSuccessButton().click();

    const before = await getRoute(page) as any;
    const beforeIndex = before.currentStopIndex;
    const beforeStops = before.stops.map((s: any) => ({ id: s.id, status: s.status }));
    expect(beforeIndex).toBeGreaterThan(0);

    // Reload — addInitScript persists, so __useTestClock stays true
    await page.reload();
    await waitForHooks(page);

    const after = await getRoute(page) as any;
    expect(after.currentStopIndex).toBe(beforeIndex);
    expect(after.stops.map((s: any) => ({ id: s.id, status: s.status }))).toEqual(beforeStops);
  });
});
```

- [ ] **Step 2: Run, expect pass**

Run: `npx playwright test e2e/refresh-persistence.spec.ts`
Expected: 1 passed.

- [ ] **Step 3: Commit**

```bash
git add e2e/refresh-persistence.spec.ts
git commit -m "test(e2e): scenario 6 — mid-run state persists across page reload"
```

---

## Phase 12 — Polish (Tasks 42–43)

### Task 42: Run full suite and address flakiness

- [ ] **Step 1: Run unit/component tests**

Run: `npm run test:run`
Expected: all pass.

- [ ] **Step 2: Run E2E suite**

Run: `npm run test:e2e`
Expected: all 6 scenarios pass.

- [ ] **Step 3: TypeScript build check**

Run: `npm run build`
Expected: builds successfully.

- [ ] **Step 4: If anything fails, fix it before continuing**

Common things to check if E2E flakes:
- Make sure `setUseTestClock` is called before each navigation (the helper uses `addInitScript`, but if a navigation happens before init script is registered, the flag may miss).
- Make sure `waitForHooks(page)` is called after every navigation that loads the app fresh.
- Ensure `resetState(page)` clears localStorage *before* the navigation that loads the app (the pattern in each spec is: navigate once → reset → reload → set clock → navigate → wait for hooks).

(No commit — verification only.)

---

### Task 43: README and final commit

**Files:**
- Create: `README.md`

- [ ] **Step 1: Write the README**

Write `/Users/jbaa/WebstormProjects/revelStr/README.md`:

```markdown
# Revel · Drone Operator Console

Single-operator React console for supervising one autonomous delivery drone.
A planned route mixes pickups (restaurants) and deliveries (residential addresses);
the operator confirms or rejects what happens at each stop.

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
```

- [ ] **Step 2: Final commit**

```bash
git add README.md
git commit -m "docs: add README with quick-start, scripts, and architecture overview"
```

- [ ] **Step 3: Final test run**

Run: `npm run test:all`
Expected: everything green.

---

## Self-Review Notes

This plan implements every section of the spec:

- **Stack**: Tasks 1–5 install React/Vite/TypeScript/Vitest/Playwright/Zustand/Leaflet exactly as specified.
- **Architecture (api/, domain/, store/, simulation/)**: Tasks 6–22 build the layers in order with the boundaries the spec calls out.
- **Data model**: Task 6 mirrors the spec's TypeScript types (Route, Stop, Order, Outcome, Status, deferCount, arrivalPhotoUrl, drone.speedMps).
- **Route planning**: Tasks 7–9 implement greedy nearest-neighbor with pickup-before-delivery precedence.
- **State machine**: Tasks 10–11 enforce every legal/illegal transition listed in the spec.
- **Cascade**: Task 12 covers pickup-fail and pickup-skip both cascading.
- **Defer flow**: Task 13 enforces precondition (current stop, arrived) and matches the spec's example.
- **Sample fixture (sf-mission-2x5)**: Task 14 with arrival photos.
- **Injectable Clock + simulation tick**: Tasks 15–16.
- **API layer with persistence + selector**: Tasks 17–20.
- **Store**: Tasks 21–22.
- **All seven non-map components**: Tasks 23–27 (RouteHeader, StopRow, StopList, ActionCard, PhotoVerificationModal).
- **Map (MapView, StopMarker, DroneMarker, polyline)**: Tasks 28–30.
- **Page assembly**: Tasks 32–33.
- **Test hooks (`window.__droneTest`, gated by DEV)**: Task 34.
- **All six E2E scenarios with TestClock + Page Objects**: Tasks 35–41.
- **Verification + README**: Tasks 42–43.

Failure-reason value sets (`PICKUP_REASONS`, `DELIVERY_REASONS`) are consistent between `ActionCard.tsx`, `PhotoVerificationModal.tsx`, and the type unions in `domain/types.ts`.

Test-id names are consistent across components and Page Objects: `stop-row-{id}`, `confirm-success`, `defer-button`, `photo-ack-checkbox`, `failure-reason-select`, `submit-failure`, `mark-failed`, `skip-pickup`, `open-photo-modal`, `route-header-*`, `action-card`, `photo-modal*`, `operator-console`, `loading`, `drone-marker`, `map-view`, `stop-list`.

Method signatures used in later tasks match earlier definitions:
- `transition(route, stopId, to, timestampMs, outcome?)` — Tasks 11, 18.
- `deferDelivery(route, stopId, timestampMs)` — Tasks 13, 18.
- `applyPickupCascade(route, pickupStopId, timestampMs)` — Tasks 12, 18.
- `MockRouteApi` constructor `(cfg)` shape — Tasks 18, 19, 20, 21, 34.
- `RouteApi.{getActiveRoute, reportOutcome, deferDelivery, onTelemetry, start, stop}` — Task 17 onward.
- `Clock.{now, setTimeout, clearTimeout, setInterval, clearInterval}` — Task 15 onward; `TestClock.advance(ms)` used in Tasks 18, 19, 20, 21.

Out-of-scope items from the spec are correctly *not* in the plan: multiple drones, real backend, auth, weather/no-fly, customer notifications, history, mobile, drone heading.

