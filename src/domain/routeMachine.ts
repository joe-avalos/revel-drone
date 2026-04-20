import type { Outcome, Route, Stop, StopStatus } from './types';
import { isTerminal } from './types';

type Kind = Stop['kind'];

const PICKUP_TRANSITIONS: ReadonlyArray<readonly [StopStatus, StopStatus]> = [
  ['queued',  'enroute'],
  ['enroute', 'arrived'],
  ['arrived', 'departed'],
  ['arrived', 'failed'],
  ['arrived', 'skipped'],
  ['queued',  'canceled'],
  ['enroute', 'canceled'],
];

const DELIVERY_TRANSITIONS: ReadonlyArray<readonly [StopStatus, StopStatus]> = [
  ['queued',  'enroute'],
  ['enroute', 'arrived'],
  ['arrived', 'departed'],
  ['arrived', 'failed'],
  ['queued',  'canceled'],
  ['enroute', 'canceled'],
];

export function isLegalTransition(kind: Kind, from: StopStatus, to: StopStatus): boolean {
  const table = kind === 'pickup' ? PICKUP_TRANSITIONS : DELIVERY_TRANSITIONS;
  return table.some(([f, t]) => f === from && t === to);
}

export function transition(
  route: Route,
  stopId: string,
  to: StopStatus,
  timestampMs: number,
  outcome?: Outcome,
): Route {
  const idx = route.stops.findIndex(s => s.id === stopId);
  if (idx === -1) throw new Error(`stop not found: ${stopId}`);
  const stop = route.stops[idx];
  if (!isLegalTransition(stop.kind, stop.status, to)) {
    throw new Error(`illegal transition for ${stop.kind} ${stopId}: ${stop.status} → ${to}`);
  }

  const updatedStop = {
    ...stop,
    status: to,
    timestamps: { ...stop.timestamps, [to]: timestampMs },
    ...(outcome !== undefined ? { outcome } : {}),
  } as Route['stops'][number];

  const stops = route.stops.map((s, i) => (i === idx ? updatedStop : s));
  const allTerminal = stops.every(s => isTerminal(s.status));
  return {
    ...route,
    stops,
    status: allTerminal ? 'completed' : route.status,
  };
}

export function deferDelivery(route: Route, stopId: string, timestampMs: number): Route {
  const idx = route.stops.findIndex(s => s.id === stopId);
  if (idx === -1) throw new Error(`stop not found: ${stopId}`);
  const stop = route.stops[idx];
  if (stop.kind !== 'delivery') throw new Error(`deferDelivery: only delivery stops can be deferred (got ${stop.kind})`);
  if (idx !== route.currentStopIndex) throw new Error(`deferDelivery: only the current stop can be deferred`);
  if (stop.status !== 'arrived') throw new Error(`deferDelivery: stop must be in arrived (got ${stop.status})`);

  const requeued = {
    ...stop,
    status: 'queued' as const,
    deferCount: stop.deferCount + 1,
    timestamps: { ...stop.timestamps, queued: timestampMs },
    outcome: undefined,
    arrivalPhotoUrl: undefined,
  };

  const without = route.stops.slice(0, idx).concat(route.stops.slice(idx + 1));
  const stops = [...without, requeued];

  return { ...route, stops };
}
