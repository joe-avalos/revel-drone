import { useEffect, useState } from 'react';
import styles from './PhotoVerificationModal.module.css';
import type { DeliveryFailureReason } from '../domain/types';

interface Props {
  open: boolean;
  photoUrl: string;
  address: string;
  customerName: string;
  onConfirm: () => void;
  onFailed: (reason: string) => void;
  onClose: () => void;
}

const REASONS: { value: DeliveryFailureReason; label: string }[] = [
  { value: 'customer_unreachable', label: 'Customer unreachable' },
  { value: 'bad_address', label: 'Bad address' },
  { value: 'unsafe_drop_zone', label: 'Unsafe drop zone' },
  { value: 'other', label: 'Other' },
];

export function PhotoVerificationModal({ open, photoUrl, address, customerName, onConfirm, onFailed, onClose }: Props) {
  const [acked, setAcked] = useState(false);
  const [reason, setReason] = useState<string>('');

  useEffect(() => {
    if (!open) { setAcked(false); setReason(''); return; }
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.backdrop} role="dialog" aria-modal="true" data-testid="photo-modal">
      <div className={styles.modal}>
        <div className={styles.header}>
          <span className={styles.title}>Drone Camera · Drop Verification</span>
          <button className={styles.close} onClick={onClose} aria-label="Close" data-testid="photo-modal-close">×</button>
        </div>
        <img className={styles.image} src={photoUrl} alt="Drone camera capture of the drop zone" data-testid="photo-modal-image" />
        <div className={styles.body}>
          <div className={styles.meta}>{address}</div>
          <div className={styles.meta}>Customer: {customerName}</div>
          <label className={styles.checkboxRow}>
            <input type="checkbox" checked={acked} onChange={e => setAcked(e.target.checked)} data-testid="photo-ack-checkbox" />
            I have verified the photo shows a valid, safe drop.
          </label>
          <div className={styles.actions}>
            <button
              className={`${styles.btn} ${styles.primary}`}
              disabled={!acked}
              onClick={onConfirm}
              data-testid="confirm-success"
            >Confirm Success</button>
            <select className={styles.select} value={reason} onChange={e => setReason(e.target.value)} data-testid="failure-reason-select">
              <option value="">Select failure reason…</option>
              {REASONS.map(r => (<option key={r.value} value={r.value}>{r.label}</option>))}
            </select>
            <button
              className={`${styles.btn} ${styles.danger}`}
              disabled={!reason}
              onClick={() => onFailed(reason)}
              data-testid="submit-failure"
            >Report Failure</button>
          </div>
        </div>
      </div>
    </div>
  );
}
