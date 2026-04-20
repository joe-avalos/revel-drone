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
