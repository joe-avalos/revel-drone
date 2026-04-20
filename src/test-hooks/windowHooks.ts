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
