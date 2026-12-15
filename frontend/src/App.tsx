import { useCallback, useState } from 'react';
import {
  DEFAULT_SORT,
  RATINGS,
  getEnvironment,
  getHealth,
  listCompanies,
  type CompanySummary,
  type ListCompaniesQuery,
} from './api/client';
import { CompanyDetailPanel } from './components/CompanyDetailPanel';
import { CoverageTable } from './components/CoverageTable';
import { EnvironmentBadge } from './components/EnvironmentBadge';
import { Filters, type FilterValues } from './components/Filters';
import { HealthIndicator } from './components/HealthIndicator';
import { ErrorPanel, Loading } from './components/StatusMessages';
import { useAsync } from './useAsync';

function toQuery(filters: FilterValues): ListCompaniesQuery {
  const query: ListCompaniesQuery = {};
  if (filters.sector) query.sector = filters.sector;
  if (filters.rating) query.rating = filters.rating;
  if (filters.sort !== DEFAULT_SORT) query.sort = filters.sort;
  return query;
}

function RatingSummary({ items }: { items: CompanySummary[] }) {
  const counts = { BUY: 0, HOLD: 0, SELL: 0 };
  for (const item of items) counts[item.rating]++;

  return (
    <p className="result-count" aria-label="Rating breakdown">
      {RATINGS.map((rating, index) => (
        <span key={rating}>{index > 0 && ' '}{rating}: {counts[rating]}</span>
      ))}
    </p>
  );
}

export default function App() {
  const [filters, setFilters] = useState<FilterValues>({ sector: '', rating: '', sort: DEFAULT_SORT });
  const [selectedTicker, setSelectedTicker] = useState<string | null>(null);

  const [environment] = useAsync((signal) => getEnvironment(signal), []);
  const [health] = useAsync((signal) => getHealth(signal), []);
  const [companies, retryCompanies] = useAsync(
    (signal) => listCompanies(toQuery(filters), signal),
    [filters.sector, filters.rating, filters.sort],
  );

  const closeDetail = useCallback(() => setSelectedTicker(null), []);

  return (
    <div className="app">
      <header className="app-header">
        <h1>Equity Research Coverage (synthetic data)</h1>
        <div className="header-meta">
          <EnvironmentBadge state={environment} />
          <HealthIndicator state={health} />
        </div>
      </header>

      <main className={selectedTicker ? 'layout with-detail' : 'layout'}>
        <section className="coverage" aria-labelledby="coverage-heading" aria-busy={companies.status === 'loading'}>
          <h2 id="coverage-heading">Coverage</h2>
          <Filters value={filters} onChange={setFilters} />
          {companies.status === 'loading' && <Loading label="Loading coverage…" />}
          {companies.status === 'error' && (
            <ErrorPanel error={companies.error} onRetry={retryCompanies} />
          )}
          {companies.status === 'success' && (
            <>
              <RatingSummary items={companies.data.items} />
              {companies.data.items.length === 0 ? (
                <p className="empty-state">No companies match these filters.</p>
              ) : (
                <>
                  <p className="result-count">
                    Showing {companies.data.count} {companies.data.count === 1 ? 'company' : 'companies'}
                  </p>
                  <CoverageTable
                    items={companies.data.items}
                    sort={filters.sort}
                    onSort={(sort) => setFilters((f) => ({ ...f, sort }))}
                    selectedTicker={selectedTicker}
                    onSelect={setSelectedTicker}
                  />
                </>
              )}
            </>
          )}
        </section>

        {selectedTicker && (
          <CompanyDetailPanel key={selectedTicker} ticker={selectedTicker} onClose={closeDetail} />
        )}
      </main>

      <footer className="app-footer">
        All companies, tickers, analysts and prices are fictional. This is a demo and not investment
        advice.
      </footer>
    </div>
  );
}
