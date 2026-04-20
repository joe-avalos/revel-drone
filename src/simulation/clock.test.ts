import { describe, it, expect, vi } from 'vitest';
import { TestClock } from './clock';

describe('TestClock', () => {
  it('starts at the given epoch', () => {
    const c = new TestClock(1000);
    expect(c.now()).toBe(1000);
  });

  it('advance() moves time forward and fires due timers in order', () => {
    const c = new TestClock(0);
    const calls: string[] = [];
    c.setTimeout(() => calls.push('a'), 50);
    c.setTimeout(() => calls.push('b'), 100);
    c.setTimeout(() => calls.push('c'), 25);
    c.advance(60);
    expect(calls).toEqual(['c', 'a']);
    expect(c.now()).toBe(60);
  });

  it('setInterval fires repeatedly while advancing', () => {
    const c = new TestClock(0);
    const fn = vi.fn();
    c.setInterval(fn, 100);
    c.advance(350);
    expect(fn).toHaveBeenCalledTimes(3);
  });

  it('clearInterval stops further firings', () => {
    const c = new TestClock(0);
    const fn = vi.fn();
    const id = c.setInterval(fn, 50);
    c.advance(120);
    c.clearInterval(id);
    c.advance(500);
    expect(fn).toHaveBeenCalledTimes(2);
  });

  it('clearTimeout cancels a pending timer', () => {
    const c = new TestClock(0);
    const fn = vi.fn();
    const id = c.setTimeout(fn, 100);
    c.clearTimeout(id);
    c.advance(500);
    expect(fn).not.toHaveBeenCalled();
  });
});
