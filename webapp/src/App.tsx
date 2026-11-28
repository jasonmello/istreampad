import { Deck } from './Deck';
import { Desktop } from './Desktop';
import { UiIcon } from './Icon';
import { isDesktopLaunch } from './net';
import { PairScreen } from './Pair';
import { useDeck } from './store';

function useStatusNote(): string | null {
  const status = useDeck((s) => s.status);
  const obs = useDeck((s) => s.live.obs);
  const profile = useDeck((s) => s.profile);
  if (status === 'offline') return 'Computer not reachable. Retrying…';
  if (profile && !obs.connected) return obs.error ?? 'Connecting to OBS…';
  return null;
}

function StatusBar() {
  const status = useDeck((s) => s.status);
  const note = useStatusNote();
  return (
    <>
      <span className={`status-dot ${status}`} title={status} />
      {note && (
        <div className="status-note" role="status">
          <UiIcon name={status === 'offline' ? 'WifiOff' : 'Unplug'} size={14} /> {note}
        </div>
      )}
    </>
  );
}

function Toast() {
  const toast = useDeck((s) => s.toast);
  return toast ? (
    <div className="toast" role="alert">
      {toast}
    </div>
  ) : null;
}

export function App() {
  const needPair = useDeck((s) => s.needPair);
  const note = useStatusNote();
  if (isDesktopLaunch()) {
    return (
      <>
        <Desktop />
        <Toast />
      </>
    );
  }
  return (
    <div className={`app${note ? ' has-note' : ''}`}>
      {needPair ? <PairScreen /> : <Deck />}
      <StatusBar />
      <Toast />
    </div>
  );
}
