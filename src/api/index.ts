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
