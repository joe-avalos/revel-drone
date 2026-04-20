export type OrderId = string;
export type StopId = string;
export type RouteId = string;

export interface LatLng {
  lat: number;
  lng: number;
}

export interface Order {
  id: OrderId;
  restaurantId: string;
  dropoff: LatLng & { address: string; customerName: string };
  items: { name: string; qty: number }[];
}

export type StopStatus =
  | 'queued'
  | 'enroute'
  | 'arrived'
  | 'departed'
  | 'failed'
  | 'skipped'
  | 'canceled';

export const TERMINAL_STATUSES: StopStatus[] = [
  'departed',
  'failed',
  'skipped',
  'canceled',
];

export type PickupFailureReason =
  | 'restaurant_closed'
  | 'items_unavailable'
  | 'restaurant_unreachable'
  | 'other';

export type DeliveryFailureReason =
  | 'customer_unreachable'
  | 'bad_address'
  | 'unsafe_drop_zone'
  | 'other';

export type Outcome =
  | { kind: 'success'; proofPhotoUrl?: string }
  | { kind: 'failed'; reason: string; detail?: string };

export interface PickupStop {
  id: StopId;
  kind: 'pickup';
  restaurantId: string;
  restaurantName: string;
  coords: LatLng;
  orderIds: OrderId[];
  status: StopStatus;
  outcome?: Outcome;
  timestamps: Partial<Record<StopStatus, number>>;
}

export interface DeliveryStop {
  id: StopId;
  kind: 'delivery';
  orderId: OrderId;
  coords: LatLng;
  status: StopStatus;
  outcome?: Outcome;
  arrivalPhotoUrl?: string;
  deferCount: number;
  timestamps: Partial<Record<StopStatus, number>>;
}

export type Stop = PickupStop | DeliveryStop;

export interface Drone {
  id: string;
  depotCoords: LatLng;
  speedMps: number;
  batteryPct?: number;
}

export interface Route {
  id: RouteId;
  operatorId: string;
  drone: Drone;
  orders: Order[];
  stops: Stop[];
  currentStopIndex: number;
  status: 'active' | 'completed' | 'aborted';
}

export const isTerminal = (status: StopStatus): boolean =>
  TERMINAL_STATUSES.includes(status);
