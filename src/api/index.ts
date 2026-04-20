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
