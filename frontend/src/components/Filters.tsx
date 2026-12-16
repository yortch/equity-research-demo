import { useState } from 'react';
import { MAX_SEARCH_LENGTH, RATINGS, SECTORS, SORT_KEYS, type Rating, type Sector, type SortKey } from '../api/client';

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
  /** The applied (trimmed) search text; empty means no search. */
  q: string;
  sort: SortKey;
}

export function Filters({
  value,
  onChange,
}: {
  value: FilterValues;
  onChange: (next: FilterValues) => void;
}) {
  const [draft, setDraft] = useState(value.q);

  const applySearch = () => {
    const q = draft.trim();
    setDraft(q);
    if (q !== value.q) onChange({ ...value, q });
  };
  const clearSearch = () => {
    setDraft('');
    if (value.q !== '') onChange({ ...value, q: '' });
  };

  return (
    <form
      className="filters"
      onSubmit={(e) => {
        e.preventDefault();
        applySearch();
      }}
      aria-label="Coverage filters"
    >
      <div className="search-field">
        <label>
          Search by ticker or name
          <input
            type="search"
            value={draft}
            maxLength={MAX_SEARCH_LENGTH}
            onChange={(e) => setDraft(e.target.value)}
          />
        </label>
        <button type="submit">Search</button>
        {(draft !== '' || value.q !== '') && (
          <button type="button" onClick={clearSearch}>
            Clear search
          </button>
        )}
      </div>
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
