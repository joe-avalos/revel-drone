import { describe, it, expect } from 'vitest';
import { stepPosition, ARRIVAL_RADIUS_M } from './tick';

describe('stepPosition', () => {
  it('returns target if remaining distance <= step distance', () => {
    const from = { lat: 37.760, lng: -122.395 };
    const to   = { lat: 37.760, lng: -122.3955 }; // ~44m east-ish
    const result = stepPosition(from, to, /*meters*/ 1000);
    expect(result.position).toEqual(to);
    expect(result.arrived).toBe(true);
  });

  it('moves a fraction of the way at low speed', () => {
    const from = { lat: 37.760, lng: -122.395 };
    const to   = { lat: 37.760, lng: -122.380 }; // ~1.3km east
    const result = stepPosition(from, to, /*meters*/ 130);
    expect(result.arrived).toBe(false);
    expect(result.position.lng).toBeGreaterThan(from.lng);
    expect(result.position.lng).toBeLessThan(to.lng);
  });

  it('declares arrival when within ARRIVAL_RADIUS_M of target', () => {
    const from = { lat: 37.760, lng: -122.395 };
    // Move 10m short of target; with arrival radius 15m, should arrive
    const to = { lat: 37.760, lng: -122.395 + 0.0001 }; // ~9m
    const result = stepPosition(from, to, /*meters*/ 0);
    // distance ~9m < 15m; arrived even with zero step
    expect(result.arrived).toBe(true);
  });

  it('exposes ARRIVAL_RADIUS_M as 15', () => {
    expect(ARRIVAL_RADIUS_M).toBe(15);
  });
});
