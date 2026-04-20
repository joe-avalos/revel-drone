import type { LatLng, Order, OrderId, Stop, PickupStop, DeliveryStop } from './types';
import { haversineMeters } from './distance';

export interface RestaurantInput {
  id: string;
  name: string;
  coords: LatLng;
  orderIds: OrderId[];
}

interface Candidate {
  kind: 'pickup' | 'delivery';
  refId: string; // restaurantId or orderId
  coords: LatLng;
}

export function planRoute(depot: LatLng, restaurants: RestaurantInput[], orders: Order[]): Stop[] {
  const orderById = new Map(orders.map(o => [o.id, o]));
  const restaurantById = new Map(restaurants.map(r => [r.id, r]));

  const remainingPickups = new Map(restaurants.map(r => [r.id, r]));
  const remainingDeliveries = new Map(orders.map(o => [o.id, o]));
  const placedPickupRestaurantIds = new Set<string>();

  const stops: Stop[] = [];
  let cursor: LatLng = depot;

  while (remainingPickups.size + remainingDeliveries.size > 0) {
    const candidates: Candidate[] = [];

    for (const r of remainingPickups.values()) {
      candidates.push({ kind: 'pickup', refId: r.id, coords: r.coords });
    }
    for (const o of remainingDeliveries.values()) {
      if (placedPickupRestaurantIds.has(o.restaurantId)) {
        candidates.push({ kind: 'delivery', refId: o.id, coords: o.dropoff });
      }
    }

    if (candidates.length === 0) {
      throw new Error('planRoute: no legal next stop — orphan delivery without pickup');
    }

    candidates.sort((a, b) => haversineMeters(cursor, a.coords) - haversineMeters(cursor, b.coords));
    const next = candidates[0];

    if (next.kind === 'pickup') {
      const r = restaurantById.get(next.refId)!;
      const pickup: PickupStop = {
        id: `pickup-${r.id}`,
        kind: 'pickup',
        restaurantId: r.id,
        restaurantName: r.name,
        coords: r.coords,
        orderIds: r.orderIds,
        status: 'queued',
        timestamps: {},
      };
      stops.push(pickup);
      placedPickupRestaurantIds.add(r.id);
      remainingPickups.delete(r.id);
      cursor = r.coords;
    } else {
      const o = orderById.get(next.refId)!;
      const delivery: DeliveryStop = {
        id: `delivery-${o.id}`,
        kind: 'delivery',
        orderId: o.id,
        coords: o.dropoff,
        status: 'queued',
        deferCount: 0,
        timestamps: {},
      };
      stops.push(delivery);
      remainingDeliveries.delete(o.id);
      cursor = o.dropoff;
    }
  }

  return stops;
}
