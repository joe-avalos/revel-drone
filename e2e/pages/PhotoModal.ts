import type { Page } from '@playwright/test';

export class PhotoModal {
  constructor(private page: Page) {}

  modal() { return this.page.getByTestId('photo-modal'); }
  image() { return this.page.getByTestId('photo-modal-image'); }
  ackCheckbox() { return this.modal().getByTestId('photo-ack-checkbox'); }
  confirmButton() { return this.modal().getByTestId('confirm-success'); }
  failureReasonSelect() { return this.modal().getByTestId('failure-reason-select'); }
  submitFailureButton() { return this.modal().getByTestId('submit-failure'); }
  closeButton() { return this.modal().getByTestId('photo-modal-close'); }
}
