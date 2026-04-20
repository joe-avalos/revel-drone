import styles from './RouteHeader.module.css';

interface Props {
  routeId: string;
  droneId: string;
  batteryPct?: number;
  status: 'active' | 'completed' | 'aborted';
  completedCount: number;
  totalCount: number;
}

export function RouteHeader({ routeId, droneId, batteryPct, status, completedCount, totalCount }: Props) {
  return (
    <header className={styles.bar} data-testid="route-header">
      <div className={styles.brand}>REVEL · DRONE OPS</div>
      <div className={styles.field}>
        <span className={styles.label}>Route</span>
        <span className={styles.value} data-testid="route-header-route-id">{routeId}</span>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Drone</span>
        <span className={styles.value} data-testid="route-header-drone-id">{droneId}</span>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Battery</span>
        <span className={styles.value} data-testid="route-header-battery">
          {batteryPct !== undefined ? `${batteryPct}%` : '—'}
        </span>
      </div>
      <div className={styles.field}>
        <span className={styles.label}>Progress</span>
        <span className={styles.value} data-testid="route-header-progress">{completedCount} / {totalCount}</span>
      </div>
      <div className={styles.spacer} />
      <span
        className={`${styles.statusBadge} ${styles[status]}`}
        data-testid="route-header-status"
      >{status}</span>
    </header>
  );
}
