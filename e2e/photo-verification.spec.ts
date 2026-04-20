import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, forceArrival } from './helpers/hooks';

test.describe('Scenario 4: Photo verification gating', () => {
  test('Confirm Success is disabled until ack checkbox is ticked', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Get to first delivery: confirm pickup, then arrive at delivery
    await forceArrival(page);
    await op.confirmSuccessButton().click();
    await forceArrival(page);

    await expect(modal.modal()).toBeVisible();
    await expect(modal.image()).toHaveAttribute('src', /^data:image/);
    await expect(modal.confirmButton()).toBeDisabled();
    await modal.ackCheckbox().check();
    await expect(modal.confirmButton()).toBeEnabled();
  });
});
