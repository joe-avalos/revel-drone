import { create, useStore, type StoreApi } from 'zustand';
import type { Outcome, Route, LatLng } from '../domain/types';
import type { RouteApi, Unsubscribe } from '../api/routeApi';
import { getRouteApi } from '../api';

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

let appStore: StoreApi<RouteStoreState> | null = null;

export function useRouteStore<T>(selector: (s: RouteStoreState) => T): T {
  if (!appStore) appStore = createRouteStore(getRouteApi());
  return useStore(appStore, selector);
}

export function getRouteStoreForTest(): StoreApi<RouteStoreState> | null {
  return appStore;
}

export function _resetRouteStoreForTest() {
  appStore = null;
}
