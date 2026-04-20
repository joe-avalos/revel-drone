import type { Stop, StopStatus } from './types';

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
