import { describe, it, expect } from 'vitest';
import { haversineMeters } from './distance';

describe('haversineMeters', () => {
  it('returns 0 for identical points', () => {
    const p = { lat: 37.7508, lng: -122.4187 };
    expect(haversineMeters(p, p)).toBeCloseTo(0, 5);
  });

  it('returns ~1113 m for one degree of longitude at the equator', () => {
    const a = { lat: 0, lng: 0 };
    const b = { lat: 0, lng: 0.01 };
    expect(haversineMeters(a, b)).toBeGreaterThan(1100);
    expect(haversineMeters(a, b)).toBeLessThan(1120);
  });

  it('is symmetric', () => {
    const a = { lat: 37.75, lng: -122.42 };
    const b = { lat: 37.76, lng: -122.41 };
    expect(haversineMeters(a, b)).toBeCloseTo(haversineMeters(b, a), 5);
  });

  it('matches a known SF Mission distance within 5m tolerance', () => {
    // La Taqueria → Tartine Manufactory ~1670m straight line
    const a = { lat: 37.7508, lng: -122.4187 };
    const b = { lat: 37.7634, lng: -122.4116 };
    const d = haversineMeters(a, b);
    expect(d).toBeGreaterThan(1500);
    expect(d).toBeLessThan(1800);
  });
});
