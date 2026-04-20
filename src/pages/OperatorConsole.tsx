import { useEffect, useState } from 'react';
import { useRouteStore } from '../store/useRouteStore';
import { RouteHeader } from '../components/RouteHeader';
import { MapView } from '../components/MapView';
import { StopList } from '../components/StopList';
import { ActionCard } from '../components/ActionCard';
import { PhotoVerificationModal } from '../components/PhotoVerificationModal';
import { isTerminal } from '../domain/types';
import styles from './OperatorConsole.module.css';

export function OperatorConsole() {
  const route = useRouteStore(s => s.route);
  const dronePosition = useRouteStore(s => s.dronePosition);
  const init = useRouteStore(s => s.init);
  const teardown = useRouteStore(s => s.teardown);
  const reportOutcome = useRouteStore(s => s.reportOutcome);
  const deferDelivery = useRouteStore(s => s.deferDelivery);

  const [photoOpen, setPhotoOpen] = useState(false);

  useEffect(() => {
    init();
    return () => teardown();
  }, [init, teardown]);

  const currentStop = route ? (route.stops[route.currentStopIndex] ?? null) : null;

  // Auto-open photo modal when delivery arrives
  useEffect(() => {
    if (!currentStop) return;
    if (currentStop.kind === 'delivery' && currentStop.status === 'arrived') {
      setPhotoOpen(true);
    }
    if (currentStop.status !== 'arrived') {
      setPhotoOpen(false);
    }
  }, [currentStop?.id, currentStop?.status, currentStop?.kind]);

  if (!route) {
    return <div className={styles.shell} data-testid="loading">Loading route…</div>;
  }

  const completedCount = route.stops.filter(s => isTerminal(s.status)).length;

  const handleSuccess = () => currentStop && reportOutcome(currentStop.id, { kind: 'success' });
  const handleFailed = (reason: string) => currentStop && reportOutcome(currentStop.id, { kind: 'failed', reason });
  const handleSkip = () => currentStop && reportOutcome(currentStop.id, { kind: 'failed', reason: 'skipped' });
  const handleDefer = () => currentStop && deferDelivery(currentStop.id);

  const order = currentStop && currentStop.kind === 'delivery'
    ? route.orders.find(o => o.id === currentStop.orderId)
    : undefined;

  return (
    <div className={styles.shell} data-testid="operator-console">
      <RouteHeader
        routeId={route.id}
        droneId={route.drone.id}
        batteryPct={route.drone.batteryPct}
        status={route.status}
        completedCount={completedCount}
        totalCount={route.stops.length}
      />
      <main className={styles.body}>
        <div className={styles.mapPane}>
          <MapView route={route} dronePosition={dronePosition} />
        </div>
        <aside className={styles.rightRail}>
          <StopList route={route} />
          <div className={styles.actionPane}>
            <ActionCard
              stop={currentStop}
              onSuccess={handleSuccess}
              onFailed={handleFailed}
              onSkip={handleSkip}
              onDefer={handleDefer}
              onOpenPhoto={() => setPhotoOpen(true)}
            />
          </div>
        </aside>
      </main>

      {currentStop && currentStop.kind === 'delivery' && currentStop.arrivalPhotoUrl && order && (
        <PhotoVerificationModal
          open={photoOpen}
          photoUrl={currentStop.arrivalPhotoUrl}
          address={order.dropoff.address}
          customerName={order.dropoff.customerName}
          onConfirm={() => { setPhotoOpen(false); handleSuccess(); }}
          onFailed={(reason) => { setPhotoOpen(false); handleFailed(reason); }}
          onClose={() => setPhotoOpen(false)}
        />
      )}
    </div>
  );
}
