import type { Route, Order } from '../domain/types';
import { StopRow } from './StopRow';
import styles from './StopList.module.css';

interface Props { route: Route; }

export function StopList({ route }: Props) {
  const ordersById = new Map<string, Order>(route.orders.map(o => [o.id, o]));
  return (
    <section>
      <div className={styles.heading}>Route Stops ({route.stops.length})</div>
      <ul className={styles.list} data-testid="stop-list">
        {route.stops.map((stop, i) => {
          const order = stop.kind === 'delivery' ? ordersById.get(stop.orderId) : undefined;
          return (
            <StopRow
              key={stop.id}
              stop={stop}
              isCurrent={i === route.currentStopIndex}
              customerName={order?.dropoff.customerName}
              address={order?.dropoff.address}
            />
          );
        })}
      </ul>
    </section>
  );
}
