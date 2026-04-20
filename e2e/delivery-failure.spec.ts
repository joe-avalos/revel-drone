import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 5: Delivery failure', () => {
  test('reported failure is terminal and the route advances', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Get to first delivery
    await forceArrival(page);
    await op.confirmSuccessButton().click();
    await forceArrival(page);
    let route = await getRoute(page) as any;
    const failedId = route.stops[route.currentStopIndex].id;

    // Use modal's failure flow
    await modal.failureReasonSelect().selectOption('bad_address');
    await modal.submitFailureButton().click();

    route = await getRoute(page) as any;
    const failedStop = route.stops.find((s: any) => s.id === failedId);
    expect(failedStop.status).toBe('failed');
    expect(failedStop.outcome.reason).toBe('bad_address');

    // Drone should have advanced to the next stop
    expect(route.currentStopIndex).toBeGreaterThan(route.stops.findIndex((s: any) => s.id === failedId));
  });
});
