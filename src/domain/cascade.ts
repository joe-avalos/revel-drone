import type { Route } from './types';
import { isTerminal } from './types';

const FAILURE_STATUSES = new Set(['failed', 'skipped'] as const);

export function applyPickupCascade(route: Route, pickupStopId: string, timestampMs: number): Route {
  const pickup = route.stops.find(s => s.id === pickupStopId);
  if (!pickup) throw new Error(`stop not found: ${pickupStopId}`);
  if (pickup.kind !== 'pickup') throw new Error(`stop ${pickupStopId} is not a pickup`);
  if (!FAILURE_STATUSES.has(pickup.status as 'failed' | 'skipped')) {
    throw new Error(`pickup ${pickupStopId} is not in a failure state (status=${pickup.status})`);
  }

  const targetOrderIds = new Set(pickup.orderIds);
  const stops = route.stops.map(s => {
    if (s.kind !== 'delivery') return s;
    if (!targetOrderIds.has(s.orderId)) return s;
    if (isTerminal(s.status)) return s;
    return {
      ...s,
      status: 'canceled' as const,
      timestamps: { ...s.timestamps, canceled: timestampMs },
    };
  });

  const allTerminal = stops.every(s => isTerminal(s.status));
  return {
    ...route,
    stops,
    status: allTerminal ? 'completed' : route.status,
  };
}
