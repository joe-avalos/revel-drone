import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 1: Happy path', () => {
  test('walks through 2 pickups and 5 deliveries successfully', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);
    await expect(op.console()).toBeVisible();

    // Walk all 7 stops
    for (let i = 0; i < 7; i++) {
      await forceArrival(page);

      const route = await getRoute(page) as any;
      const current = route.stops[route.currentStopIndex];
      expect(current.status).toBe('arrived');

      if (current.kind === 'pickup') {
        await op.confirmSuccessButton().click();
      } else {
        await expect(modal.modal()).toBeVisible();
        await modal.ackCheckbox().check();
        await modal.confirmButton().click();
      }
    }

    await expect(op.routeStatus()).toHaveText(/completed/i);
    await expect(op.routeProgress()).toHaveText(/7 \/ 7/);
  });
});
