import { describe, it, expect } from 'vitest';
import { isLegalTransition } from './routeMachine';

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
