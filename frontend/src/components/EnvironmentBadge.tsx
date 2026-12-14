import type { EnvironmentInfo } from '../api/client';
import type { AsyncState } from '../useAsync';

export function environmentLabel(env: EnvironmentInfo): string {
  return `${env.environment.toUpperCase()} · ${env.databaseEngine} · ${env.datasetId}`;
}

export function EnvironmentBadge({ state }: { state: AsyncState<EnvironmentInfo> }) {
  if (state.status === 'loading') {
    return (
      <span className="env-badge env-loading" role="status" data-testid="environment-badge">
        environment loading…
      </span>
    );
  }
  if (state.status === 'error') {
    return (
      <span
        className="env-badge env-unknown"
        data-testid="environment-badge"
        title="The /api/v1/environment endpoint could not be read."
      >
        ⚠ environment unknown
      </span>
    );
  }
  const env = state.data;
  return (
    <span
      className={`env-badge env-${env.environment}`}
      data-testid="environment-badge"
      title={`${env.companyCount} synthetic companies`}
    >
      {environmentLabel(env)}
    </span>
  );
}
