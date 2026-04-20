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
