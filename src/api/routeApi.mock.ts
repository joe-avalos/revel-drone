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
