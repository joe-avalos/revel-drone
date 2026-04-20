import type { Page } from '@playwright/test';

export async function setUseTestClock(page: Page) {
  // Runs before any page script on every navigation, including reloads.
  await page.addInitScript(() => { (window as any).__useTestClock = true; });
}

export async function resetState(page: Page) {
  await page.evaluate(() => {
    localStorage.clear();
  });
}

export async function getRoute(page: Page) {
  return page.evaluate(() => (window as any).__droneTest!.getRoute());
}

export async function forceArrival(page: Page) {
  await page.evaluate(() => (window as any).__droneTest!.forceArrival());
}

export async function advanceClock(page: Page, ms: number) {
  await page.evaluate((ms) => (window as any).__droneTest!.advanceClock(ms), ms);
}

export async function waitForHooks(page: Page) {
  await page.waitForFunction(() => Boolean((window as any).__droneTest));
}
