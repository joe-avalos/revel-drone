import { describe, it, expect } from 'vitest';
import { applyPickupCascade } from './cascade';
import type { Route, PickupStop, DeliveryStop } from './types';

const pickup = (id: string, orderIds: string[], status: PickupStop['status']): PickupStop => ({
  id, kind: 'pickup', restaurantId: id, restaurantName: id, coords: { lat: 0, lng: 0 },
  orderIds, status, timestamps: {},
});

const delivery = (id: string, orderId: string, status: DeliveryStop['status']): DeliveryStop => ({
  id, kind: 'delivery', orderId, coords: { lat: 0, lng: 0 },
  status, deferCount: 0, timestamps: {},
});

const route = (stops: (PickupStop | DeliveryStop)[]): Route => ({
  id: 'r', operatorId: 'op', drone: { id: 'd', depotCoords: { lat: 0, lng: 0 }, speedMps: 15 },
  orders: [], stops, currentStopIndex: 0, status: 'active',
});

describe('applyPickupCascade', () => {
  it('cancels every queued delivery whose orderId belongs to the failed pickup', () => {
    const r = route([
      pickup('p1', ['o1', 'o2'], 'failed'),
      delivery('d1', 'o1', 'queued'),
      delivery('d2', 'o2', 'queued'),
      delivery('d3', 'o3', 'queued'),
    ]);
    const next = applyPickupCascade(r, 'p1', 99);
    expect(next.stops[1].status).toBe('canceled');
    expect(next.stops[2].status).toBe('canceled');
    expect(next.stops[3].status).toBe('queued');
  });

  it('cancels enroute deliveries too', () => {
    const r = route([
      pickup('p1', ['o1'], 'skipped'),
      delivery('d1', 'o1', 'enroute'),
    ]);
    const next = applyPickupCascade(r, 'p1', 1);
    expect(next.stops[1].status).toBe('canceled');
  });

  it('does not touch deliveries already in a terminal state', () => {
    const r = route([
      pickup('p1', ['o1'], 'failed'),
      delivery('d1', 'o1', 'departed'),
    ]);
    const next = applyPickupCascade(r, 'p1', 1);
    expect(next.stops[1].status).toBe('departed');
  });

  it('throws if the referenced stop is not a pickup', () => {
    const r = route([delivery('d1', 'o1', 'failed')]);
    expect(() => applyPickupCascade(r, 'd1', 1)).toThrow(/not a pickup/);
  });

  it('throws if the pickup is not in a failure state', () => {
    const r = route([pickup('p1', ['o1'], 'arrived')]);
    expect(() => applyPickupCascade(r, 'p1', 1)).toThrow(/not in a failure state/);
  });

  it('marks route as completed if cascade leaves no active stops', () => {
    const r = route([
      pickup('p1', ['o1'], 'failed'),
      delivery('d1', 'o1', 'queued'),
    ]);
    const next = applyPickupCascade(r, 'p1', 1);
    expect(next.status).toBe('completed');
  });
});
