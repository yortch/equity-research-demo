import { formatMoney, type CompanySummary, type SortKey } from '../api/client';

type SortField = 'ticker' | 'name' | 'price' | 'targetPrice';

function SortableHeader({
  field,
  label,
  sort,
  onSort,
}: {
  field: SortField;
  label: string;
  sort: SortKey;
  onSort: (next: SortKey) => void;
}) {
  const direction = sort === field ? 'ascending' : sort === `-${field}` ? 'descending' : 'none';
  const next: SortKey = direction === 'ascending' ? `-${field}` : field;
  return (
    <th scope="col" aria-sort={direction}>
      <button type="button" className="sort-button" onClick={() => onSort(next)}>
        {label}
        <span aria-hidden="true" className="sort-indicator">
          {direction === 'ascending' ? '▲' : direction === 'descending' ? '▼' : '↕'}
        </span>
      </button>
    </th>
  );
}

export function CoverageTable({
  items,
  sort,
  onSort,
  selectedTicker,
  onSelect,
}: {
  items: CompanySummary[];
  sort: SortKey;
  onSort: (next: SortKey) => void;
  selectedTicker: string | null;
  onSelect: (ticker: string) => void;
}) {
  return (
    <table className="coverage-table">
      <caption className="visually-hidden">
        Coverage list. Select a ticker to view research detail.
      </caption>
      <thead>
        <tr>
          <SortableHeader field="ticker" label="Ticker" sort={sort} onSort={onSort} />
          <SortableHeader field="name" label="Name" sort={sort} onSort={onSort} />
          <th scope="col">Sector</th>
          <th scope="col">Rating</th>
          <SortableHeader field="price" label="Price" sort={sort} onSort={onSort} />
          <SortableHeader field="targetPrice" label="Target price" sort={sort} onSort={onSort} />
          <th scope="col">Last updated</th>
        </tr>
      </thead>
      <tbody>
        {items.map((company) => {
          const selected = company.ticker === selectedTicker;
          return (
            <tr
              key={company.ticker}
              className={selected ? 'selected' : undefined}
              aria-current={selected ? true : undefined}
              onClick={() => onSelect(company.ticker)}
            >
              <td>
                <button
                  type="button"
                  className="ticker-button"
                  aria-label={`View details for ${company.ticker}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(company.ticker);
                  }}
                >
                  {company.ticker}
                </button>
              </td>
              <td>{company.name}</td>
              <td>{company.sector}</td>
              <td>
                <span className={`rating rating-${company.rating.toLowerCase()}`}>
                  {company.rating}
                </span>
              </td>
              <td className="num">{formatMoney(company.price)}</td>
              <td className="num">{formatMoney(company.targetPrice)}</td>
              <td>
                <time dateTime={company.lastUpdated}>{company.lastUpdated}</time>
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
