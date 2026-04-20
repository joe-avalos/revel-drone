import type { Order, LatLng } from '../../domain/types';
import type { RestaurantInput } from '../../domain/routePlanner';
import { samplePhotos } from './photos';

export const sfMission2x5 = {
  depot: { lat: 37.7600, lng: -122.3900 } as LatLng,
  restaurants: [
    { id: 'r1', name: 'La Taqueria',          coords: { lat: 37.7508, lng: -122.4187 }, orderIds: ['o1', 'o2'] },
    { id: 'r2', name: 'Tartine Manufactory',  coords: { lat: 37.7634, lng: -122.4116 }, orderIds: ['o3', 'o4', 'o5'] },
  ] as RestaurantInput[],
  orders: [
    { id: 'o1', restaurantId: 'r1', dropoff: { lat: 37.7657, lng: -122.4194, address: '3201 16th St',     customerName: 'Avery N.' },  items: [{ name: 'Carne Asada Burrito', qty: 1 }] },
    { id: 'o2', restaurantId: 'r1', dropoff: { lat: 37.7547, lng: -122.4214, address: '826 Valencia St',  customerName: 'Mei R.' },    items: [{ name: 'Al Pastor Tacos', qty: 3 }] },
    { id: 'o3', restaurantId: 'r2', dropoff: { lat: 37.7522, lng: -122.4108, address: '3030 24th St',     customerName: 'Sam K.' },    items: [{ name: 'Country Loaf', qty: 1 }, { name: 'Morning Bun', qty: 2 }] },
    { id: 'o4', restaurantId: 'r2', dropoff: { lat: 37.7591, lng: -122.4145, address: '2580 Folsom St',   customerName: 'Devon P.' },  items: [{ name: 'Chocolate Croissant', qty: 4 }] },
    { id: 'o5', restaurantId: 'r2', dropoff: { lat: 37.7589, lng: -122.4106, address: '1132 Treat Ave',   customerName: 'Hana T.' },   items: [{ name: 'Quiche', qty: 1 }] },
  ] as Order[],
  arrivalPhotos: samplePhotos as Record<string, string>,
} as const;
