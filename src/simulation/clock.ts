export interface Clock {
  now(): number;
  setTimeout(fn: () => void, ms: number): number;
  clearTimeout(id: number): void;
  setInterval(fn: () => void, ms: number): number;
  clearInterval(id: number): void;
}

export class RealClock implements Clock {
  now() { return Date.now(); }
  setTimeout(fn: () => void, ms: number) { return globalThis.setTimeout(fn, ms) as unknown as number; }
  clearTimeout(id: number) { globalThis.clearTimeout(id); }
  setInterval(fn: () => void, ms: number) { return globalThis.setInterval(fn, ms) as unknown as number; }
  clearInterval(id: number) { globalThis.clearInterval(id); }
}

interface TimerEntry {
  id: number;
  fireAt: number;
  fn: () => void;
  intervalMs?: number;
}

export class TestClock implements Clock {
  private current: number;
  private nextId = 1;
  private timers: TimerEntry[] = [];

  constructor(start = 0) {
    this.current = start;
  }

  now(): number {
    return this.current;
  }

  setTimeout(fn: () => void, ms: number): number {
    const id = this.nextId++;
    this.timers.push({ id, fireAt: this.current + ms, fn });
    return id;
  }

  clearTimeout(id: number): void {
    this.timers = this.timers.filter(t => t.id !== id);
  }

  setInterval(fn: () => void, ms: number): number {
    const id = this.nextId++;
    this.timers.push({ id, fireAt: this.current + ms, fn, intervalMs: ms });
    return id;
  }

  clearInterval(id: number): void {
    this.timers = this.timers.filter(t => t.id !== id);
  }

  advance(ms: number): void {
    const target = this.current + ms;
    while (true) {
      const due = this.timers.filter(t => t.fireAt <= target);
      if (due.length === 0) break;
      due.sort((a, b) => a.fireAt - b.fireAt);
      const next = due[0];
      this.current = next.fireAt;
      next.fn();
      if (next.intervalMs !== undefined) {
        next.fireAt += next.intervalMs;
      } else {
        this.timers = this.timers.filter(t => t.id !== next.id);
      }
    }
    this.current = target;
  }
}
