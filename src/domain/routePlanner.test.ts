import { describe, it, expect } from 'vitest';
import { planRoute } from './routePlanner';
import type { Order, LatLng } from './types';

const depot: LatLng = { lat: 37.76, lng: -122.39 };

const order = (id: string, restaurantId: string, restCoords: LatLng, dropCoords: LatLng): Order => ({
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
