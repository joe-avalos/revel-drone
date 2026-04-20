import type { Stop } from '../domain/types';
import styles from './StopRow.module.css';

interface Props {
  stop: Stop;
  isCurrent: boolean;
  customerName?: string;
  address?: string;
}

export function StopRow({ stop, isCurrent, customerName, address }: Props) {
  const kindLabel = stop.kind === 'pickup' ? 'PICKUP' : 'DROP';
  const title = stop.kind === 'pickup'
    ? stop.restaurantName
    : (address ?? '—');
  const subtitle = stop.kind === 'pickup'
    ? `${stop.orderIds.length} orders`
    : (customerName ?? '');

  return (
    <li
      className={styles.row}
      data-testid={`stop-row-${stop.id}`}
      data-current={isCurrent ? 'true' : 'false'}
    >
      <div className={styles.kind}>{kindLabel}</div>
      <div>
        <div className={styles.title}>{title}</div>
        <div className={styles.subtitle}>{subtitle}</div>
      </div>
      <div className={styles.right}>
        {stop.kind === 'delivery' && stop.deferCount > 0 && (
          <span
            className={styles.deferredBadge}
            data-testid={`stop-row-${stop.id}-deferred-badge`}
          >Deferred {stop.deferCount}×</span>
        )}
        <span className={`${styles.statusBadge} ${styles['s-' + stop.status]}`}>{stop.status}</span>
      </div>
    </li>
  );
}
