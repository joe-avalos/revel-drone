import { describe, it, expect, vi } from 'vitest';
import { stopMarkerColor } from './StopMarker';

describe('stopMarkerColor', () => {
  it.each([
    ['queued', 'pickup'],
    ['enroute', 'pickup'],
    ['arrived', 'pickup'],
    ['departed', 'pickup'],
    ['failed', 'pickup'],
    ['skipped', 'pickup'],
    ['canceled', 'delivery'],
  ] as const)('returns a non-empty hex color for %s/%s', (status, kind) => {
    const c = stopMarkerColor(status, kind);
    expect(c).toMatch(/^#[0-9a-fA-F]{6}$/);
  });

  it('current stop emits the accent color regardless of base status', () => {
    const c = stopMarkerColor('queued', 'pickup', /*isCurrent*/ true);
    expect(c.toLowerCase()).toBe('#00d0c2');
  });
});
