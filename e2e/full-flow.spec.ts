import { test, expect, type Page } from '@playwright/test';
import { OperatorPage } from './pages/OperatorPage';
import { PhotoModal } from './pages/PhotoModal';
import { setUseTestClock, resetState, waitForHooks, advanceClock, getRoute } from './helpers/hooks';

/**
 * Drives drone simulation forward by stepMs increments until the current stop
 * reaches `arrived` (or the route completes). Throws if neither happens within maxMs.
 * Unlike `forceArrival`, this exercises the real tick loop, position interpolation,
 * and arrival detection.
 */
async function advanceUntilArrivedOrComplete(page: Page, maxMs = 1_800_000, stepMs = 5_000) {
  let advanced = 0;
  while (advanced < maxMs) {
    const route = await getRoute(page) as any;
    if (route.status === 'completed') return route;
    const current = route.stops[route.currentStopIndex];
    if (current && current.status === 'arrived') return route;
    await advanceClock(page, stepMs);
    advanced += stepMs;
  }
  throw new Error(`Drone did not arrive within ${maxMs}ms of simulated time`);
}

test.describe('Scenario 7: Full user flow with simulation', () => {
  test('operator supervises an entire route, verifying photo content at every delivery', async ({ page }) => {
    await setUseTestClock(page);
    const op = new OperatorPage(page);
    const modal = new PhotoModal(page);

    // Cold-load: navigate, wipe persisted state, reload to get a fresh session.
    await op.goto();
    await resetState(page);
    await page.reload();
    await setUseTestClock(page);
    await op.goto();
    await waitForHooks(page);

    // Initial dashboard sanity
    await expect(op.console()).toBeVisible();
    await expect(op.routeStatus()).toHaveText(/active/i);
    await expect(op.routeProgress()).toHaveText(/0 \/ 7/);

    const initialRoute = await getRoute(page) as any;
    expect(initialRoute.stops).toHaveLength(7);
    expect(initialRoute.stops.every((s: any) => s.status === 'queued')).toBe(true);

    // Walk every stop. Loop terminates when the route reaches 'completed'.
    let safetyCounter = 0;
    while (safetyCounter++ < 20) {
      const route = await advanceUntilArrivedOrComplete(page);
      if (route.status === 'completed') break;

      const current = route.stops[route.currentStopIndex];
      expect(current.status).toBe('arrived');

      // Status badge in the stop list should reflect 'arrived'
      const row = op.stopRow(current.id);
      await expect(row).toBeVisible();
      await expect(row).toContainText(/arrived/i);

      if (current.kind === 'pickup') {
        // Pickup flow: a single confirm click. No modal involved.
        await expect(op.confirmSuccessButton()).toBeEnabled();
        await op.confirmSuccessButton().click();

        // The stop should leave the current slot (its index is now terminal)
        await expect.poll(async () => {
          const r = await getRoute(page) as any;
          return r.stops.find((s: any) => s.id === current.id).status;
        }).toBe('departed');
      } else {
        // Delivery flow: photo modal should open automatically on arrival.
        await expect(modal.modal()).toBeVisible();

        // Image must be a populated SVG data URL with the expected alt text.
        const imgSrc = await modal.image().getAttribute('src');
        expect(imgSrc).toMatch(/^data:image\/svg\+xml/);
        expect(imgSrc!.length).toBeGreaterThan(200);
        await expect(modal.image()).toHaveAttribute('alt', /drone camera/i);

        // Address + customer name from the fixture should appear in the modal.
        const order = (initialRoute.orders as any[]).find(o => o.id === current.orderId);
        expect(order).toBeTruthy();
        await expect(modal.modal()).toContainText(order.dropoff.address);
        await expect(modal.modal()).toContainText(order.dropoff.customerName);

        // Confirm Success must be gated by the ack checkbox.
        await expect(modal.confirmButton()).toBeDisabled();
        await modal.ackCheckbox().check();
        await expect(modal.confirmButton()).toBeEnabled();
        await modal.confirmButton().click();

        // Modal closes and the stop transitions to departed.
        await expect(modal.modal()).not.toBeVisible();
        await expect.poll(async () => {
          const r = await getRoute(page) as any;
          return r.stops.find((s: any) => s.id === current.id).status;
        }).toBe('departed');
      }
    }

    // End state: route shows completed in the header, every stop ended with success.
    await expect(op.routeStatus()).toHaveText(/completed/i);
    await expect(op.routeProgress()).toHaveText(/7 \/ 7/);

    const finalRoute = await getRoute(page) as any;
    expect(finalRoute.status).toBe('completed');
    expect(finalRoute.stops).toHaveLength(7);
    for (const stop of finalRoute.stops) {
      expect(stop.status).toBe('departed');
      expect(stop.outcome).toEqual({ kind: 'success' });
      if (stop.kind === 'delivery') {
        expect(stop.arrivalPhotoUrl).toMatch(/^data:image\/svg\+xml/);
      }
    }
  });
});
