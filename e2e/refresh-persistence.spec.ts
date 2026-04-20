import { test, expect } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { setUseTestClock, resetState, waitForHooks, forceArrival, getRoute } from './helpers/hooks';

test.describe('Scenario 6: Refresh persistence', () => {
  test('mid-run state survives page reload', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);

    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Complete first stop (pickup)
    await forceArrival(page);
    await op.confirmSuccessButton().click();

    const before = await getRoute(page) as any;
    const beforeIndex = before.currentStopIndex;
    const beforeStops = before.stops.map((s: any) => ({ id: s.id, status: s.status }));
    expect(beforeIndex).toBeGreaterThan(0);

    // Reload — addInitScript persists, so __useTestClock stays true
    await page.reload();
    await waitForHooks(page);

    const after = await getRoute(page) as any;
    expect(after.currentStopIndex).toBe(beforeIndex);
    expect(after.stops.map((s: any) => ({ id: s.id, status: s.status }))).toEqual(beforeStops);
  });
});
