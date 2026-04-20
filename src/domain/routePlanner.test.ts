import { describe, it, expect } from 'vitest';
import { planRoute } from './routePlanner';
import type { Order, LatLng } from './types';

const depot: LatLng = { lat: 37.76, lng: -122.39 };

const order = (id: string, restaurantId: string, _restCoords: LatLng, dropCoords: LatLng): Order => ({
  id,
  restaurantId,
  dropoff: { ...dropCoords, address: `${id} address`, customerName: id },
  items: [{ name: 'burrito', qty: 1 }],
});

describe('planRoute (single restaurant)', () => {
  it('returns [pickup, delivery] for one order from one restaurant', () => {
    const restaurantCoords = { lat: 37.7508, lng: -122.4187 };
    const dropoffCoords = { lat: 37.7657, lng: -122.4194 };
    const orders = [order('o1', 'r1', restaurantCoords, dropoffCoords)];

    const stops = planRoute(depot, [{ id: 'r1', name: 'La Taqueria', coords: restaurantCoords, orderIds: ['o1'] }], orders);

    expect(stops).toHaveLength(2);
    expect(stops[0]).toMatchObject({ kind: 'pickup', restaurantId: 'r1', orderIds: ['o1'], status: 'queued' });
    expect(stops[1]).toMatchObject({ kind: 'delivery', orderId: 'o1', status: 'queued', deferCount: 0 });
  });

  it('groups multiple orders from one restaurant into a single pickup stop', () => {
    const restaurantCoords = { lat: 37.7508, lng: -122.4187 };
    const orders = [
      order('o1', 'r1', restaurantCoords, { lat: 37.7657, lng: -122.4194 }),
      order('o2', 'r1', restaurantCoords, { lat: 37.7547, lng: -122.4214 }),
    ];

    const stops = planRoute(depot, [{ id: 'r1', name: 'La Taqueria', coords: restaurantCoords, orderIds: ['o1', 'o2'] }], orders);

    const pickups = stops.filter(s => s.kind === 'pickup');
    expect(pickups).toHaveLength(1);
    expect(pickups[0]).toMatchObject({ orderIds: expect.arrayContaining(['o1', 'o2']) });
    const deliveries = stops.filter(s => s.kind === 'delivery');
    expect(deliveries).toHaveLength(2);
  });
});

describe('planRoute (multi-restaurant)', () => {
  it('respects pickup-before-delivery precedence', () => {
    // R1 close to depot; R2 far away. R1 has o1 (delivery near R2). R2 has o2 (delivery near R1).
    // Greedy must NOT place delivery o2 (near R1) right after pickup R1 — its pickup R2 isn't done.
    const r1 = { lat: 37.760, lng: -122.395 };
    const r2 = { lat: 37.760, lng: -122.430 };
    const d_o1 = { lat: 37.760, lng: -122.428 }; // near R2
    const d_o2 = { lat: 37.760, lng: -122.397 }; // near R1
    const orders = [
      { id: 'o1', restaurantId: 'r1', dropoff: { ...d_o1, address: '', customerName: '' }, items: [] },
      { id: 'o2', restaurantId: 'r2', dropoff: { ...d_o2, address: '', customerName: '' }, items: [] },
    ];
    const restaurants = [
      { id: 'r1', name: 'R1', coords: r1, orderIds: ['o1'] },
      { id: 'r2', name: 'R2', coords: r2, orderIds: ['o2'] },
    ];

    const stops = planRoute(depot, restaurants, orders);

    const placedAt = (predicate: (s: typeof stops[0]) => boolean) =>
      stops.findIndex(predicate);
    const idxR1 = placedAt(s => s.kind === 'pickup' && s.restaurantId === 'r1');
    const idxR2 = placedAt(s => s.kind === 'pickup' && s.restaurantId === 'r2');
    const idxO1 = placedAt(s => s.kind === 'delivery' && s.orderId === 'o1');
    const idxO2 = placedAt(s => s.kind === 'delivery' && s.orderId === 'o2');

    expect(idxO1).toBeGreaterThan(idxR1);
    expect(idxO2).toBeGreaterThan(idxR2);
  });

  it('chooses the nearest legal candidate at each step (greedy)', () => {
    // Single restaurant, two deliveries — far one should come second
    const restCoords = { lat: 37.760, lng: -122.395 };
    const near = { lat: 37.761, lng: -122.395 };
    const far  = { lat: 37.760, lng: -122.420 };
    const orders = [
      { id: 'oFar',  restaurantId: 'r1', dropoff: { ...far,  address: '', customerName: '' }, items: [] },
      { id: 'oNear', restaurantId: 'r1', dropoff: { ...near, address: '', customerName: '' }, items: [] },
    ];
    const restaurants = [{ id: 'r1', name: 'R1', coords: restCoords, orderIds: ['oFar', 'oNear'] }];

    const stops = planRoute(depot, restaurants, orders);

    expect(stops[0].kind).toBe('pickup');
    expect(stops[1]).toMatchObject({ kind: 'delivery', orderId: 'oNear' });
    expect(stops[2]).toMatchObject({ kind: 'delivery', orderId: 'oFar' });
  });

  it('throws on an orphan delivery (order with no matching restaurant)', () => {
    const orders = [
      { id: 'o1', restaurantId: 'rMissing', dropoff: { lat: 37.76, lng: -122.4, address: '', customerName: '' }, items: [] },
    ];
    expect(() => planRoute(depot, [], orders)).toThrow(/orphan delivery/);
  });
});
