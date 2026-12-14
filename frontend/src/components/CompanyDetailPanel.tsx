import { useEffect } from 'react';
import { formatMoney, getCompany } from '../api/client';
import { useAsync } from '../useAsync';
import { ErrorPanel, Loading } from './StatusMessages';

export function CompanyDetailPanel({ ticker, onClose }: { ticker: string; onClose: () => void }) {
  const [state, retry] = useAsync((signal) => getCompany(ticker, signal), [ticker]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <aside
      className="detail-panel"
      aria-label={`Company detail for ${ticker}`}
      aria-busy={state.status === 'loading'}
    >
      <div className="detail-header">
        <h2>{state.status === 'success' ? `${state.data.name} (${state.data.ticker})` : ticker}</h2>
        <button type="button" onClick={onClose} aria-label="Close company detail">
          ← Back to list
        </button>
      </div>
      {state.status === 'loading' && <Loading label={`Loading ${ticker}…`} />}
      {state.status === 'error' && <ErrorPanel error={state.error} onRetry={retry} ticker={ticker} />}
      {state.status === 'success' && (
        <>
          <dl className="detail-grid">
            <dt>Sector</dt>
            <dd>{state.data.sector}</dd>
            <dt>Rating</dt>
            <dd>
              <span className={`rating rating-${state.data.rating.toLowerCase()}`}>
                {state.data.rating}
              </span>
            </dd>
            <dt>Price</dt>
            <dd className="num">
              {formatMoney(state.data.price)} {state.data.currency}
            </dd>
            <dt>Target price</dt>
            <dd className="num">
              {formatMoney(state.data.targetPrice)} {state.data.currency}
            </dd>
            <dt>Analyst</dt>
            <dd>{state.data.analyst}</dd>
            <dt>Coverage initiated</dt>
            <dd>
              <time dateTime={state.data.coverageInitiated}>{state.data.coverageInitiated}</time>
            </dd>
            <dt>Last updated</dt>
            <dd>
              <time dateTime={state.data.lastUpdated}>{state.data.lastUpdated}</time>
            </dd>
          </dl>
          <h3>Thesis</h3>
          <p className="thesis">{state.data.thesis}</p>
        </>
      )}
    </aside>
  );
}
