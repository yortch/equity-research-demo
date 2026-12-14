import type { Health } from '../api/client';
import type { AsyncState } from '../useAsync';

export function HealthIndicator({ state }: { state: AsyncState<Health> }) {
  let text: string;
  let tone: 'ok' | 'bad' | 'pending';
  if (state.status === 'loading') {
    text = 'checking…';
    tone = 'pending';
  } else if (state.status === 'error') {
    text = 'unreachable';
    tone = 'bad';
  } else {
    const { status, database } = state.data;
    text = `API ${status} · DB ${database}`;
    tone = status === 'UP' && database === 'UP' ? 'ok' : 'bad';
  }
  return (
    <span className={`health health-${tone}`} data-testid="health-indicator">
      <span className="health-dot" aria-hidden="true" />
      Health: {text}
    </span>
  );
}
