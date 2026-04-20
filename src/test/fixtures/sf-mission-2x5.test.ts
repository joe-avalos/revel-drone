import { describe, it, expect } from 'vitest';
import { sfMission2x5 } from './sf-mission-2x5';

describe('sf-mission-2x5 fixture', () => {
  it('has 2 restaurants and 5 orders', () => {
    expect(sfMission2x5.restaurants).toHaveLength(2);
    expect(sfMission2x5.orders).toHaveLength(5);
  });

  it('every order references one of the fixture restaurants', () => {
    const restaurantIds = new Set(sfMission2x5.restaurants.map(r => r.id));
    for (const o of sfMission2x5.orders) {
      expect(restaurantIds.has(o.restaurantId)).toBe(true);
    }
  });

  it('every order has a non-empty arrival photo URL', () => {
    for (const o of sfMission2x5.orders) {
      expect(sfMission2x5.arrivalPhotos[o.id]).toMatch(/^data:image/);
    }
  });

  it('depot coords are inside SF', () => {
    const { lat, lng } = sfMission2x5.depot;
    expect(lat).toBeGreaterThan(37.7);
    expect(lat).toBeLessThan(37.8);
    expect(lng).toBeGreaterThan(-122.5);
    expect(lng).toBeLessThan(-122.3);
  });
});
