import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ActionCard } from './ActionCard';
import type { PickupStop, DeliveryStop } from '../domain/types';

const pickup: PickupStop = {
  id: 'p1', kind: 'pickup', restaurantId: 'r1', restaurantName: 'La Taqueria',
  coords: { lat: 0, lng: 0 }, orderIds: ['o1','o2'], status: 'arrived', timestamps: {},
};
const delivery: DeliveryStop = {
  id: 'd1', kind: 'delivery', orderId: 'o1', coords: { lat: 0, lng: 0 },
  status: 'arrived', deferCount: 0, arrivalPhotoUrl: 'data:image/svg+xml,xxx', timestamps: {},
};

describe('ActionCard', () => {
  it('shows nothing when stop is null', () => {
    const { container } = render(<ActionCard stop={null} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    expect(container.querySelector('[data-testid="action-card"]')?.textContent).toContain('No active stop');
  });

  it('pickup arrived: shows Confirm Pickup, Skip, Mark Failed', () => {
    render(<ActionCard stop={pickup} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    expect(screen.getByTestId('confirm-success')).toBeEnabled();
    expect(screen.getByTestId('skip-pickup')).toBeEnabled();
    expect(screen.getByTestId('mark-failed')).toBeEnabled();
    expect(screen.queryByTestId('defer-button')).toBeNull();
  });

  it('delivery arrived: shows Open Photo button (no Confirm here — modal owns it) plus Defer', async () => {
    const onOpenPhoto = vi.fn();
    render(<ActionCard stop={delivery} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={onOpenPhoto} />);
    const openBtn = screen.getByTestId('open-photo-modal');
    await userEvent.click(openBtn);
    expect(onOpenPhoto).toHaveBeenCalled();
    expect(screen.getByTestId('defer-button')).toBeEnabled();
  });

  it('non-arrived stops show waiting state', () => {
    render(<ActionCard stop={{ ...pickup, status: 'enroute' }} onSuccess={() => {}} onFailed={() => {}} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    expect(screen.getByTestId('action-card').textContent).toContain('Drone enroute');
  });

  it('mark-failed click reveals reason select and submit', async () => {
    const onFailed = vi.fn();
    render(<ActionCard stop={pickup} onSuccess={() => {}} onFailed={onFailed} onSkip={() => {}} onDefer={() => {}} onOpenPhoto={() => {}} />);
    await userEvent.click(screen.getByTestId('mark-failed'));
    const select = screen.getByTestId('failure-reason-select');
    await userEvent.selectOptions(select, 'restaurant_closed');
    await userEvent.click(screen.getByTestId('submit-failure'));
    expect(onFailed).toHaveBeenCalledWith('restaurant_closed');
  });
});
