import { describe, it, expect } from 'vitest';
import { isLegalTransition } from './routeMachine';
import { transition } from './routeMachine';
import type { Route, PickupStop, DeliveryStop } from './types';

const makePickup = (overrides: Partial<PickupStop> = {}): PickupStop => ({
  id: 'p1',
  kind: 'pickup',
  restaurantId: 'r1',
  restaurantName: 'R1',
  coords: { lat: 0, lng: 0 },
  orderIds: ['o1'],
  status: 'queued',
  timestamps: {},
  ...overrides,
});

const makeDelivery = (overrides: Partial<DeliveryStop> = {}): DeliveryStop => ({
  id: 'd1',
  kind: 'delivery',
  orderId: 'o1',
  coords: { lat: 0, lng: 0 },
  status: 'queued',
  deferCount: 0,
  timestamps: {},
  ...overrides,
});

const makeRoute = (stops: (PickupStop | DeliveryStop)[]): Route => ({
  id: 'route1',
  operatorId: 'op1',
  drone: { id: 'drone1', depotCoords: { lat: 0, lng: 0 }, speedMps: 15 },
  orders: [],
  stops,
  currentStopIndex: 0,
  status: 'active',
});

describe('isLegalTransition', () => {
  describe('pickup', () => {
    it.each([
      ['queued',  'enroute',  true],
      ['enroute', 'arrived',  true],
      ['arrived', 'departed', true],
      ['arrived', 'failed',   true],
      ['arrived', 'skipped',  true],
      ['queued',  'canceled', true],
      ['enroute', 'canceled', true],
    ] as const)('pickup %s → %s = %s', (from, to, ok) => {
      expect(isLegalTransition('pickup', from, to)).toBe(ok);
    });

    it.each([
      ['queued',   'arrived'],
      ['queued',   'departed'],
      ['arrived',  'enroute'],
      ['departed', 'failed'],
      ['failed',   'departed'],
      ['canceled', 'arrived'],
    ] as const)('pickup %s → %s is illegal', (from, to) => {
      expect(isLegalTransition('pickup', from, to)).toBe(false);
    });

    it('pickup never goes to canceled via operator action — only cascade (we do not enforce that here, just the shape)', () => {
      // canceled is "legal as a target" only when triggered by cascade; the engine doesn't distinguish source.
      expect(isLegalTransition('pickup', 'queued', 'canceled')).toBe(true);
    });
  });

  describe('delivery', () => {
    it.each([
      ['queued',  'enroute',  true],
      ['enroute', 'arrived',  true],
      ['arrived', 'departed', true],
      ['arrived', 'failed',   true],
      ['queued',  'canceled', true],
      ['enroute', 'canceled', true],
    ] as const)('delivery %s → %s = %s', (from, to, ok) => {
      expect(isLegalTransition('delivery', from, to)).toBe(ok);
    });

    it.each([
      ['arrived',  'skipped'],   // delivery never goes to skipped
      ['departed', 'failed'],
      ['queued',   'arrived'],
    ] as const)('delivery %s → %s is illegal', (from, to) => {
      expect(isLegalTransition('delivery', from, to)).toBe(false);
    });
  });
});

describe('transition', () => {
  it('updates the targeted stop status', () => {
    const r = makeRoute([makePickup({ status: 'queued' })]);
    const next = transition(r, 'p1', 'enroute', 1000);
    expect(next.stops[0].status).toBe('enroute');
    expect(next.stops[0].timestamps.enroute).toBe(1000);
  });

  it('records outcome when provided', () => {
    const r = makeRoute([makePickup({ status: 'arrived' })]);
    const next = transition(r, 'p1', 'departed', 2000, { kind: 'success' });
    expect(next.stops[0].outcome).toEqual({ kind: 'success' });
  });

  it('throws on illegal transition', () => {
    const r = makeRoute([makePickup({ status: 'queued' })]);
    expect(() => transition(r, 'p1', 'departed', 1)).toThrow(/illegal transition/);
  });

  it('throws if stop is not found', () => {
    const r = makeRoute([makePickup()]);
    expect(() => transition(r, 'nope', 'enroute', 1)).toThrow(/stop not found/);
  });

  it('does not mutate the input route', () => {
    const r = makeRoute([makePickup({ status: 'queued' })]);
    const before = JSON.stringify(r);
    transition(r, 'p1', 'enroute', 1);
    expect(JSON.stringify(r)).toBe(before);
  });

  it('marks route as completed when every stop reaches a terminal state', () => {
    const r = makeRoute([makePickup({ status: 'departed' }), makeDelivery({ status: 'arrived' })]);
    const next = transition(r, 'd1', 'departed', 5000, { kind: 'success' });
    expect(next.status).toBe('completed');
  });

  it('keeps route active while any stop is still queued or enroute', () => {
    const r = makeRoute([makePickup({ status: 'arrived' }), makeDelivery({ status: 'queued' })]);
    const next = transition(r, 'p1', 'departed', 1, { kind: 'success' });
    expect(next.status).toBe('active');
  });
});

import { deferDelivery } from './routeMachine';

describe('deferDelivery', () => {
  it('moves the current arrived delivery to the end of stops, resets to queued, increments deferCount', () => {
    const r = makeRoute([
      makePickup({ id: 'p1', status: 'departed' }),
      makeDelivery({ id: 'd1', status: 'arrived', arrivalPhotoUrl: 'photo' }),
      makeDelivery({ id: 'd2', status: 'queued' }),
      makeDelivery({ id: 'd3', status: 'queued' }),
    ]);
    const r2 = { ...r, currentStopIndex: 1 };

    const next = deferDelivery(r2, 'd1', 1234);

    expect(next.stops.map(s => s.id)).toEqual(['p1', 'd2', 'd3', 'd1']);
    expect(next.stops[3].status).toBe('queued');
    expect((next.stops[3] as any).deferCount).toBe(1);
    expect((next.stops[3] as any).arrivalPhotoUrl).toBeUndefined();
    expect(next.currentStopIndex).toBe(1);
  });

  it('throws if the targeted stop is not the current stop', () => {
    const r = makeRoute([
      makePickup({ id: 'p1', status: 'departed' }),
      makeDelivery({ id: 'd1', status: 'arrived' }),
      makeDelivery({ id: 'd2', status: 'queued' }),
    ]);
    const r2 = { ...r, currentStopIndex: 1 };
    expect(() => deferDelivery(r2, 'd2', 1)).toThrow(/only the current stop/);
  });

  it('throws if stop is not in arrived', () => {
    const r = makeRoute([makeDelivery({ id: 'd1', status: 'queued' })]);
    expect(() => deferDelivery(r, 'd1', 1)).toThrow(/must be in arrived/);
  });

  it('throws if stop is not a delivery', () => {
    const r = makeRoute([makePickup({ id: 'p1', status: 'arrived' })]);
    expect(() => deferDelivery(r, 'p1', 1)).toThrow(/only delivery/);
  });

  it('clears outcome when deferring', () => {
    const r = makeRoute([
      makeDelivery({ id: 'd1', status: 'arrived', outcome: { kind: 'success' } }),
    ]);
    const next = deferDelivery(r, 'd1', 1);
    expect(next.stops[0].outcome).toBeUndefined();
  });
});
