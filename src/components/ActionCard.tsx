import { useState } from 'react';
import type { Stop, PickupFailureReason, DeliveryFailureReason } from '../domain/types';
import styles from './ActionCard.module.css';

interface Props {
  stop: Stop | null;
  onSuccess: () => void;
  onFailed: (reason: string, detail?: string) => void;
  onSkip: () => void;
  onDefer: () => void;
  onOpenPhoto: () => void;
}

const PICKUP_REASONS: { value: PickupFailureReason; label: string }[] = [
  { value: 'restaurant_closed', label: 'Restaurant closed' },
  { value: 'items_unavailable', label: 'Items unavailable' },
  { value: 'restaurant_unreachable', label: 'Restaurant unreachable' },
  { value: 'other', label: 'Other' },
];

const DELIVERY_REASONS: { value: DeliveryFailureReason; label: string }[] = [
  { value: 'customer_unreachable', label: 'Customer unreachable' },
  { value: 'bad_address', label: 'Bad address' },
  { value: 'unsafe_drop_zone', label: 'Unsafe drop zone' },
  { value: 'other', label: 'Other' },
];

export function ActionCard({ stop, onSuccess, onFailed, onSkip, onDefer, onOpenPhoto }: Props) {
  const [showFailForm, setShowFailForm] = useState(false);
  const [reason, setReason] = useState<string>('');

  if (!stop) {
    return <section className={styles.card} data-testid="action-card"><div className={styles.muted}>No active stop</div></section>;
  }

  const heading = stop.kind === 'pickup' ? 'PICKUP STOP' : 'DELIVERY STOP';
  const title = stop.kind === 'pickup' ? stop.restaurantName : `Order ${stop.orderId}`;

  if (stop.status !== 'arrived') {
    return (
      <section className={styles.card} data-testid="action-card">
        <div className={styles.heading}>{heading}</div>
        <div className={styles.title}>{title}</div>
        <div className={styles.muted}>
          {stop.status === 'enroute' && 'Drone enroute…'}
          {stop.status === 'queued' && 'Drone has not departed yet.'}
          {(['departed','failed','skipped','canceled'] as const).includes(stop.status as any) && `Stop ${stop.status}.`}
        </div>
      </section>
    );
  }

  const reasons = stop.kind === 'pickup' ? PICKUP_REASONS : DELIVERY_REASONS;

  const submitFailure = () => {
    if (!reason) return;
    onFailed(reason);
    setShowFailForm(false);
    setReason('');
  };

  return (
    <section className={styles.card} data-testid="action-card">
      <div className={styles.heading}>{heading} · ARRIVED</div>
      <div className={styles.title}>{title}</div>

      {stop.kind === 'pickup' && (
        <div className={styles.row}>
          <button className={`${styles.btn} ${styles.primary}`} onClick={onSuccess} data-testid="confirm-success">Confirm Pickup</button>
          <button className={`${styles.btn} ${styles.warn}`} onClick={onSkip} data-testid="skip-pickup">Skip</button>
          <button className={`${styles.btn} ${styles.danger}`} onClick={() => setShowFailForm(s => !s)} data-testid="mark-failed">Mark Failed</button>
        </div>
      )}

      {stop.kind === 'delivery' && (
        <div className={styles.row}>
          <button className={`${styles.btn} ${styles.primary}`} onClick={onOpenPhoto} data-testid="open-photo-modal">Verify & Confirm Drop</button>
          <button className={`${styles.btn} ${styles.warn}`} onClick={onDefer} data-testid="defer-button">Defer</button>
          <button className={`${styles.btn} ${styles.danger}`} onClick={() => setShowFailForm(s => !s)} data-testid="mark-failed">Mark Failed</button>
        </div>
      )}

      {showFailForm && (
        <div className={styles.row}>
          <select className={styles.select} value={reason} onChange={e => setReason(e.target.value)} data-testid="failure-reason-select">
            <option value="">Select reason…</option>
            {reasons.map(r => (<option key={r.value} value={r.value}>{r.label}</option>))}
          </select>
          <button className={`${styles.btn} ${styles.danger}`} onClick={submitFailure} disabled={!reason} data-testid="submit-failure">Submit Failure</button>
        </div>
      )}
    </section>
  );
}
