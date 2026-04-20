import { useEffect, useRef } from 'react';
import L from 'leaflet';
import type { Route, LatLng } from '../domain/types';
import { createStopMarker, type StopMarkerHandle } from './StopMarker';
import { createDroneMarker, type DroneMarkerHandle } from './DroneMarker';
import styles from './MapView.module.css';

// Fix leaflet default icon URLs for Vite. (We do not use default markers, but bundlers complain.)
import iconUrl       from 'leaflet/dist/images/marker-icon.png';
import iconRetinaUrl from 'leaflet/dist/images/marker-icon-2x.png';
import shadowUrl     from 'leaflet/dist/images/marker-shadow.png';
L.Icon.Default.mergeOptions({ iconUrl, iconRetinaUrl, shadowUrl });

interface Props {
  route: Route;
  dronePosition: LatLng | null;
}

export function MapView({ route, dronePosition }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<Map<string, StopMarkerHandle>>(new Map());
  const droneRef = useRef<DroneMarkerHandle | null>(null);
  const polylineRef = useRef<L.Polyline | null>(null);

  // Initialize map (once)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true, attributionControl: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    map.setView([route.drone.depotCoords.lat, route.drone.depotCoords.lng], 14);
    mapRef.current = map;
    return () => { map.remove(); mapRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync stop markers to current route
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const markers = markersRef.current;
    const seen = new Set<string>();

    route.stops.forEach((stop, i) => {
      seen.add(stop.id);
      const isCurrent = i === route.currentStopIndex;
      let handle = markers.get(stop.id);
      if (!handle) {
        handle = createStopMarker(map, stop, isCurrent);
        markers.set(stop.id, handle);
      } else {
        handle.update(stop, isCurrent);
      }
    });

    for (const [id, handle] of markers.entries()) {
      if (!seen.has(id)) { handle.remove(); markers.delete(id); }
    }

    // Polyline of remaining stops from current onward
    const remaining = route.stops.slice(route.currentStopIndex)
      .map(s => [s.coords.lat, s.coords.lng] as [number, number]);
    if (polylineRef.current) polylineRef.current.remove();
    if (remaining.length > 1) {
      polylineRef.current = L.polyline(remaining, { color: '#00d0c2', weight: 2, opacity: 0.6, dashArray: '6 6' }).addTo(map);
    }
  }, [route]);

  // Sync drone position
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !dronePosition) return;
    if (!droneRef.current) {
      droneRef.current = createDroneMarker(map, dronePosition);
    } else {
      droneRef.current.setPosition(dronePosition);
    }
  }, [dronePosition]);

  return <div ref={containerRef} className={styles.container} data-testid="map-view" />;
}
