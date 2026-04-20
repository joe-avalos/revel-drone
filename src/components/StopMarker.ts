import L from 'leaflet';
import type { Stop, StopStatus } from '../domain/types';

const COLORS: Record<StopStatus, string> = {
  queued:   '#6a7888',
  enroute:  '#60a5fa',
  arrived:  '#fbbf24',
  departed: '#4ade80',
  failed:   '#f87171',
  skipped:  '#c084fc',
  canceled: '#6b7280',
};

export function stopMarkerColor(status: StopStatus, _kind: Stop['kind'], isCurrent = false): string {
  if (isCurrent) return '#00d0c2';
  return COLORS[status];
}

export interface StopMarkerHandle {
  marker: L.CircleMarker;
  update(stop: Stop, isCurrent: boolean): void;
  remove(): void;
}

export function createStopMarker(map: L.Map, stop: Stop, isCurrent: boolean): StopMarkerHandle {
  const marker = L.circleMarker([stop.coords.lat, stop.coords.lng], {
    radius: stop.kind === 'pickup' ? 9 : 7,
    weight: 2,
    color: stopMarkerColor(stop.status, stop.kind, isCurrent),
    fillColor: stopMarkerColor(stop.status, stop.kind, isCurrent),
    fillOpacity: 0.6,
  }).addTo(map);

  const tooltipText = stop.kind === 'pickup'
    ? `Pickup · ${stop.restaurantName}`
    : `Delivery · order ${stop.orderId}`;
  marker.bindTooltip(tooltipText);

  return {
    marker,
    update(s: Stop, current: boolean) {
      const c = stopMarkerColor(s.status, s.kind, current);
      marker.setStyle({ color: c, fillColor: c });
    },
    remove() { marker.remove(); },
  };
}
