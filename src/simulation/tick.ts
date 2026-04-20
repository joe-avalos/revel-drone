import type { LatLng } from '../domain/types';
import { haversineMeters } from '../domain/distance';

export const ARRIVAL_RADIUS_M = 15;

export interface StepResult {
  position: LatLng;
  arrived: boolean;
}

export function stepPosition(from: LatLng, to: LatLng, stepMeters: number): StepResult {
  const distance = haversineMeters(from, to);
  if (distance <= ARRIVAL_RADIUS_M) {
    return { position: to, arrived: true };
  }
  if (stepMeters >= distance) {
    return { position: to, arrived: true };
  }
  const fraction = stepMeters / distance;
  return {
    position: {
      lat: from.lat + (to.lat - from.lat) * fraction,
      lng: from.lng + (to.lng - from.lng) * fraction,
    },
    arrived: false,
  };
}
