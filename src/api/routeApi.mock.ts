import type { Outcome, Route, LatLng, RouteId, StopStatus } from '../domain/types';
import type { RouteApi, TelemetryListener, Unsubscribe } from './routeApi';
import type { Clock } from '../simulation/clock';
import { planRoute } from '../domain/routePlanner';
import { transition, deferDelivery } from '../domain/routeMachine';
import { applyPickupCascade } from '../domain/cascade';
import { stepPosition } from '../simulation/tick';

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

export class MockRouteApi implements RouteApi {
  private route: Route;
  private dronePosition: LatLng;
  private listeners = new Set<TelemetryListener>();
  private fixture: MockRouteApiConfig['fixture'];
  private clock: Clock;
  private tickHandle?: number;
  private readonly tickMs = 100;
  private persistKey?: string;

  constructor(cfg: MockRouteApiConfig) {
    this.fixture = cfg.fixture;
    this.clock = cfg.clock;
    this.persistKey = cfg.persistKey;
    const restored = this.tryRestore();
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

  start() {
    if (this.tickHandle !== undefined) return;
    this.tickHandle = this.clock.setInterval(() => this.tick(), this.tickMs);
  }

  stop() {
    if (this.tickHandle === undefined) return;
    this.clock.clearInterval(this.tickHandle);
    this.tickHandle = undefined;
  }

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

  private emit() {
    this.persist();
    const event = { routeId: this.route.id, dronePosition: this.dronePosition, route: this.cloneRoute() };
    for (const l of this.listeners) l(event);
  }

  private cloneRoute(): Route {
    return JSON.parse(JSON.stringify(this.route));
  }
}
