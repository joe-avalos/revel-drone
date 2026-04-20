import L from 'leaflet';
import type { LatLng } from '../domain/types';

const droneIconHtml = `<div style="
  width: 18px; height: 18px; border-radius: 50%;
  background: #00d0c2; border: 2px solid #001512;
  box-shadow: 0 0 12px rgba(0, 208, 194, 0.7);
"></div>`;

const droneIcon = L.divIcon({
  html: droneIconHtml,
  className: 'drone-icon',
  iconSize: [22, 22],
  iconAnchor: [11, 11],
});

export interface DroneMarkerHandle {
  marker: L.Marker;
  setPosition(p: LatLng): void;
  remove(): void;
}

export function createDroneMarker(map: L.Map, initial: LatLng): DroneMarkerHandle {
  const marker = L.marker([initial.lat, initial.lng], { icon: droneIcon, interactive: false }).addTo(map);
  marker.getElement()?.setAttribute('data-testid', 'drone-marker');
  return {
    marker,
    setPosition(p: LatLng) { marker.setLatLng([p.lat, p.lng]); },
    remove() { marker.remove(); },
  };
}
