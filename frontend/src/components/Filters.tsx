import { RATINGS, SECTORS, SORT_KEYS, type Rating, type Sector, type SortKey } from '../api/client';

export const SORT_LABELS: Record<SortKey, string> = {
  ticker: 'Ticker (A→Z)',
  '-ticker': 'Ticker (Z→A)',
  name: 'Name (A→Z)',
  '-name': 'Name (Z→A)',
  price: 'Price (low→high)',
  '-price': 'Price (high→low)',
  targetPrice: 'Target price (low→high)',
  '-targetPrice': 'Target price (high→low)',
};

export interface FilterValues {
  sector: Sector | '';
  rating: Rating | '';
  sort: SortKey;
}

export function Filters({
  value,
  onChange,
}: {
  value: FilterValues;
  onChange: (next: FilterValues) => void;
}) {
  return (
    <form className="filters" onSubmit={(e) => e.preventDefault()} aria-label="Coverage filters">
      <label>
        Sector
        <select
          value={value.sector}
          onChange={(e) => onChange({ ...value, sector: e.target.value as Sector | '' })}
        >
          <option value="">All</option>
          {SECTORS.map((sector) => (
            <option key={sector} value={sector}>
              {sector}
            </option>
          ))}
        </select>
      </label>
      <label>
        Rating
        <select
          value={value.rating}
          onChange={(e) => onChange({ ...value, rating: e.target.value as Rating | '' })}
        >
          <option value="">All</option>
          {RATINGS.map((rating) => (
            <option key={rating} value={rating}>
              {rating}
            </option>
          ))}
        </select>
      </label>
      <label>
        Sort by
        <select
          value={value.sort}
          onChange={(e) => onChange({ ...value, sort: e.target.value as SortKey })}
        >
          {SORT_KEYS.map((key) => (
            <option key={key} value={key}>
              {SORT_LABELS[key]}
            </option>
          ))}
        </select>
      </label>
    </form>
  );
}
