import type { Page, Locator } from '@playwright/test';

export class OperatorPage {
  constructor(private page: Page) {}

  async goto() { await this.page.goto('/'); }

  loadingIndicator() { return this.page.getByTestId('loading'); }
  console() { return this.page.getByTestId('operator-console'); }
  routeStatus() { return this.page.getByTestId('route-header-status'); }
  routeProgress() { return this.page.getByTestId('route-header-progress'); }
  stopList() { return this.page.getByTestId('stop-list'); }
  actionCard() { return this.page.getByTestId('action-card'); }

  stopRow(stopId: string): Locator { return this.page.getByTestId(`stop-row-${stopId}`); }
  stopRowDeferredBadge(stopId: string): Locator { return this.page.getByTestId(`stop-row-${stopId}-deferred-badge`); }

  confirmSuccessButton() { return this.actionCard().getByTestId('confirm-success'); }
  skipPickupButton() { return this.actionCard().getByTestId('skip-pickup'); }
  markFailedButton() { return this.actionCard().getByTestId('mark-failed'); }
  deferButton() { return this.actionCard().getByTestId('defer-button'); }
  openPhotoButton() { return this.actionCard().getByTestId('open-photo-modal'); }
  failureReasonSelect() { return this.actionCard().getByTestId('failure-reason-select'); }
  submitFailureButton() { return this.actionCard().getByTestId('submit-failure'); }
}
