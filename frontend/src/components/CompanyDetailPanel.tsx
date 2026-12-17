import { useEffect } from 'react';
import { formatMoney, getCompany, getRatingHistory, type Rating } from '../api/client';
import { useAsync } from '../useAsync';
import { ErrorPanel, Loading } from './StatusMessages';

export function CompanyDetailPanel({ ticker, onClose }: { ticker: string; onClose: () => void }) {
  const [state, retry] = useAsync((signal) => getCompany(ticker, signal), [ticker]);
  const [history, retryHistory] = useAsync((signal) => getRatingHistory(ticker, signal), [ticker]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const ratingRank: Record<Rating, number> = { SELL: 0, HOLD: 1, BUY: 2 };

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
      {state.status === 'success' && (
        <section className="rating-history-section" aria-labelledby="rating-history-heading">
          <h3 id="rating-history-heading">Rating history</h3>
          {history.status === 'loading' && <Loading label="Loading rating history…" />}
          {history.status === 'error' && (
            <ErrorPanel error={history.error} onRetry={retryHistory} ticker={ticker} />
          )}
          {history.status === 'success' && (
            history.data.length === 0 ? (
              <p>No rating history is available.</p>
            ) : (
              <ol className="rating-history" aria-label="Rating history">
                {history.data.map((entry, index) => {
                  const olderEntry = history.data[index + 1];
                  const change = olderEntry === undefined
                    ? 'Initial rating'
                    : ratingRank[entry.rating] > ratingRank[olderEntry.rating]
                      ? `Upgrade to ${entry.rating}`
                      : ratingRank[entry.rating] < ratingRank[olderEntry.rating]
                        ? `Downgrade to ${entry.rating}`
                        : `Rating reaffirmed at ${entry.rating}`;
                  return (
                    <li key={entry.effectiveDate}>
                      <time dateTime={entry.effectiveDate}>{entry.effectiveDate}</time>
                      <span className={`rating rating-${entry.rating.toLowerCase()}`}>{entry.rating}</span>
                      <span className="num">Target {formatMoney(entry.targetPrice)}</span>
                      <span className="rating-change">{change}</span>
                    </li>
                  );
                })}
              </ol>
            )
          )}
        </section>
      )}
    </aside>
  );
}
