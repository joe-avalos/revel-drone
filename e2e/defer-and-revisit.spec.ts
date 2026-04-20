import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 3: Defer and revisit', () => {
  test('deferred delivery moves to end of route and is eventually completed', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Confirm the first pickup so we hit a delivery
    await forceArrival(page);
    let route = await getRoute(page) as any;
    expect(route.stops[route.currentStopIndex].kind).toBe('pickup');
    await op.confirmSuccessButton().click();

    // Force arrival at the next stop (a delivery) and defer it
    await forceArrival(page);
    route = await getRoute(page) as any;
    const deferredId = route.stops[route.currentStopIndex].id;
    expect(route.stops[route.currentStopIndex].kind).toBe('delivery');

    // Photo modal opened. Close it and use the action card's Defer button.
    await modal.closeButton().click();
    await op.deferButton().click();

    // Verify the deferred stop is now last and badge appears
    route = await getRoute(page) as any;
    expect(route.stops[route.stops.length - 1].id).toBe(deferredId);
    expect(route.stops[route.stops.length - 1].deferCount).toBe(1);
    await expect(op.stopRowDeferredBadge(deferredId)).toBeVisible();

    // Walk through all remaining stops (success or whatever current is)
    while (true) {
      route = await getRoute(page) as any;
      if (route.status === 'completed') break;
      const current = route.stops[route.currentStopIndex];
      await forceArrival(page);
      if (current.kind === 'pickup') {
        await op.confirmSuccessButton().click();
      } else {
        await modal.ackCheckbox().check();
        await modal.confirmButton().click();
      }
    }

    await expect(op.routeStatus()).toHaveText(/completed/i);
  });
});
