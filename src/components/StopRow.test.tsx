import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StopRow } from './StopRow';
import type { PickupStop, DeliveryStop } from '../domain/types';

const pickup: PickupStop = {
  id: 'p1', kind: 'pickup', restaurantId: 'r1', restaurantName: 'La Taqueria',
  coords: { lat: 0, lng: 0 }, orderIds: ['o1', 'o2'], status: 'queued', timestamps: {},
};

const delivery: DeliveryStop = {
  id: 'd1', kind: 'delivery', orderId: 'o1', coords: { lat: 0, lng: 0 },
  status: 'queued', deferCount: 0, timestamps: {},
};

describe('StopRow', () => {
  it('renders restaurant name and order count for a pickup', () => {
    render(<StopRow stop={pickup} isCurrent={false} customerName={undefined} address={undefined} />);
    const row = screen.getByTestId('stop-row-p1');
    expect(row.textContent).toContain('La Taqueria');
    expect(row.textContent).toContain('2 orders');
  });

  it('renders address and customer for a delivery', () => {
    render(<StopRow stop={delivery} isCurrent={false} customerName="Avery N." address="3201 16th St" />);
    const row = screen.getByTestId('stop-row-d1');
    expect(row.textContent).toContain('3201 16th St');
    expect(row.textContent).toContain('Avery N.');
  });

  it('shows current marker when isCurrent', () => {
    render(<StopRow stop={pickup} isCurrent customerName={undefined} address={undefined} />);
    expect(screen.getByTestId('stop-row-p1').dataset.current).toBe('true');
  });

  it('shows deferred badge with count when deferCount > 0', () => {
    render(<StopRow stop={{ ...delivery, deferCount: 2 }} isCurrent={false} customerName="X" address="Y" />);
    expect(screen.getByTestId('stop-row-d1-deferred-badge').textContent).toContain('2×');
  });

  it('renders the status text', () => {
    render(<StopRow stop={{ ...pickup, status: 'departed' }} isCurrent={false} customerName={undefined} address={undefined} />);
    expect(screen.getByTestId('stop-row-p1').textContent?.toLowerCase()).toContain('departed');
  });
});
