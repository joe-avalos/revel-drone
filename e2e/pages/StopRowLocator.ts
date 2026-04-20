import type { Page } from '@playwright/test';
export const stopRowLocator = (page: Page, id: string) => page.getByTestId(`stop-row-${id}`);
