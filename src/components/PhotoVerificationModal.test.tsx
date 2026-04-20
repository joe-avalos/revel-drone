import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PhotoVerificationModal } from './PhotoVerificationModal';

const photo = 'data:image/svg+xml,xxx';

describe('PhotoVerificationModal', () => {
  it('does not render when not open', () => {
    render(<PhotoVerificationModal open={false} photoUrl={photo} address="X" customerName="Y" onConfirm={() => {}} onFailed={() => {}} onClose={() => {}} />);
    expect(screen.queryByTestId('photo-modal')).toBeNull();
  });

  it('renders photo and details when open', () => {
    render(<PhotoVerificationModal open photoUrl={photo} address="3201 16th St" customerName="Avery" onConfirm={() => {}} onFailed={() => {}} onClose={() => {}} />);
    expect(screen.getByTestId('photo-modal')).toBeInTheDocument();
    expect(screen.getByTestId('photo-modal-image').getAttribute('src')).toBe(photo);
    expect(screen.getByText(/3201 16th St/)).toBeInTheDocument();
  });

  it('Confirm Success is disabled until ack checkbox is checked', async () => {
    const onConfirm = vi.fn();
    render(<PhotoVerificationModal open photoUrl={photo} address="X" customerName="Y" onConfirm={onConfirm} onFailed={() => {}} onClose={() => {}} />);
    const confirm = screen.getByTestId('confirm-success');
    expect(confirm).toBeDisabled();
    await userEvent.click(screen.getByTestId('photo-ack-checkbox'));
    expect(confirm).toBeEnabled();
    await userEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalled();
  });

  it('Report Failure submits with selected reason', async () => {
    const onFailed = vi.fn();
    render(<PhotoVerificationModal open photoUrl={photo} address="X" customerName="Y" onConfirm={() => {}} onFailed={onFailed} onClose={() => {}} />);
    await userEvent.selectOptions(screen.getByTestId('failure-reason-select'), 'bad_address');
    await userEvent.click(screen.getByTestId('submit-failure'));
    expect(onFailed).toHaveBeenCalledWith('bad_address');
  });

  it('ESC closes the modal', async () => {
    const onClose = vi.fn();
    render(<PhotoVerificationModal open photoUrl={photo} address="X" customerName="Y" onConfirm={() => {}} onFailed={() => {}} onClose={onClose} />);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});
