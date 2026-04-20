import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 2: Pickup-fail cascade', () => {
  test('deliveries dependent on a failed pickup become canceled', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    await forceArrival(page); // first stop is the nearest pickup
    const r1 = await getRoute(page) as any;
    const firstPickup = r1.stops[r1.currentStopIndex];
    expect(firstPickup.kind).toBe('pickup');
    const dependentOrderIds: string[] = firstPickup.orderIds;

    await op.markFailedButton().click();
    await op.failureReasonSelect().selectOption('restaurant_closed');
    await op.submitFailureButton().click();

    const r2 = await getRoute(page) as any;
    const dependentDeliveries = r2.stops.filter((s: any) => s.kind === 'delivery' && dependentOrderIds.includes(s.orderId));
    for (const d of dependentDeliveries) {
      expect(d.status).toBe('canceled');
    }
    // Other deliveries remain queued or are advancing
    const otherDeliveries = r2.stops.filter((s: any) => s.kind === 'delivery' && !dependentOrderIds.includes(s.orderId));
    for (const d of otherDeliveries) {
      expect(d.status).not.toBe('canceled');
    }
  });
});
