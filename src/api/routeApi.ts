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
