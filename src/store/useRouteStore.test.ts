import { describe, it, expect, beforeEach } from 'vitest';
import { createRouteStore } from './useRouteStore';
import { MockRouteApi } from '../api/routeApi.mock';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import { TestClock } from '../simulation/clock';

let api: MockRouteApi;
let clock: TestClock;

beforeEach(() => {
  clock = new TestClock(0);
  api = new MockRouteApi({ fixture: sfMission2x5, clock, operatorId: 'op', routeId: 'r' });
});

describe('routeStore', () => {
  it('starts with route=null and dronePosition=null', () => {
    const store = createRouteStore(api);
    const s = store.getState();
    expect(s.route).toBeNull();
    expect(s.dronePosition).toBeNull();
  });

  it('init() loads the active route and starts the api', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    expect(store.getState().route).not.toBeNull();
    expect(store.getState().route!.stops.length).toBe(7);
  });

  it('telemetry events update store dronePosition + route', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    clock.advance(500); // 5 ticks
    expect(store.getState().dronePosition).not.toEqual(sfMission2x5.depot);
  });

  it('reportOutcome forwards to api and updates store with returned route', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    const firstStop = store.getState().route!.stops[0];
    api._test_setStopStatus(firstStop.id, 'enroute');
    api._test_setStopStatus(firstStop.id, 'arrived');
    await store.getState().reportOutcome(firstStop.id, { kind: 'success' });
    expect(store.getState().route!.stops[0].status).toBe('departed');
  });

  it('deferDelivery forwards to api and updates store', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    const route = store.getState().route!;
    const firstDelivery = route.stops.find(s => s.kind === 'delivery')!;
    const idx = route.stops.findIndex(s => s.id === firstDelivery.id);
    api._test_setStopStatus(firstDelivery.id, 'enroute');
    api._test_setStopStatus(firstDelivery.id, 'arrived');
    api._test_setCurrentStopIndex(idx);

    await store.getState().deferDelivery(firstDelivery.id);
    const after = store.getState().route!;
    expect(after.stops[after.stops.length - 1].id).toBe(firstDelivery.id);
  });

  it('teardown() unsubscribes telemetry and stops api', async () => {
    const store = createRouteStore(api);
    await store.getState().init();
    clock.advance(200);
    const positionBefore = store.getState().dronePosition;
    store.getState().teardown();
    clock.advance(2000);
    expect(store.getState().dronePosition).toEqual(positionBefore);
  });
});
