import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { StopList } from './StopList';
import type { Route } from '../domain/types';
import { sfMission2x5 } from '../test/fixtures/sf-mission-2x5';
import { planRoute } from '../domain/routePlanner';

const stops = planRoute(sfMission2x5.depot, sfMission2x5.restaurants, sfMission2x5.orders);
const route: Route = {
  id: 'r', operatorId: 'op',
  drone: { id: 'd', depotCoords: sfMission2x5.depot, speedMps: 15 },
  orders: sfMission2x5.orders, stops, currentStopIndex: 1, status: 'active',
};

describe('StopList', () => {
  it('renders one row per stop', () => {
    render(<StopList route={route} />);
    expect(screen.getByTestId('stop-list').children.length).toBe(stops.length);
  });

  it('marks the current stop', () => {
    render(<StopList route={route} />);
    const currentId = stops[1].id;
    const currentRow = screen.getByTestId(`stop-row-${currentId}`);
    expect(currentRow.dataset.current).toBe('true');
  });
});
