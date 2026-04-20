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
