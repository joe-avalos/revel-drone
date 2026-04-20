import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { RouteHeader } from './RouteHeader';

describe('RouteHeader', () => {
  it('renders route id, drone id, battery, status', () => {
    render(
      <RouteHeader
        routeId="route-x"
        droneId="drone-7"
        batteryPct={84}
        status="active"
        completedCount={2}
        totalCount={7}
      />,
    );
    expect(screen.getByTestId('route-header-route-id').textContent).toContain('route-x');
    expect(screen.getByTestId('route-header-drone-id').textContent).toContain('drone-7');
    expect(screen.getByTestId('route-header-battery').textContent).toContain('84');
    expect(screen.getByTestId('route-header-status').textContent?.toLowerCase()).toContain('active');
    expect(screen.getByTestId('route-header-progress').textContent).toContain('2 / 7');
  });

  it('renders "—" when battery is undefined', () => {
    render(<RouteHeader routeId="r" droneId="d" status="active" completedCount={0} totalCount={1} />);
    expect(screen.getByTestId('route-header-battery').textContent).toContain('—');
  });
});
