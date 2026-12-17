import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import App from './App';
import type { CompanyList, EnvironmentInfo } from './api/client';
import { BACKEND_UNREACHABLE_MESSAGE } from './errors';
import { contractExample, contractExampleNames, defaultRoutes, mockApi } from './test/contract';

const companyCalls = (calls: string[]) =>
  calls.filter((url) => new URL(url, 'http://localhost').pathname === '/api/v1/companies');

async function findTable() {
  return screen.findByRole('table');
}

function expectRatingSummary(buy: number, hold: number, sell: number) {
  expect(screen.getByLabelText('Rating breakdown')).toHaveTextContent(
    `BUY: ${buy} HOLD: ${hold} SELL: ${sell}`,
  );
}

describe('App against contract examples', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('renders the coverage table from the default example with money strings verbatim', async () => {
    const { calls } = mockApi(defaultRoutes());
    render(<App />);

    expect(screen.getByText('Loading coverage…')).toHaveAttribute('role', 'status');
    const table = await findTable();
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(3);
    const aurora = within(rows[1]!).getAllByRole('cell').map((c) => c.textContent);
    expect(aurora).toEqual(['AURX', 'Aurora Robotics', 'Industrials', 'BUY', '$84.20', '$101.00', '2026-11-28']);
    expect(within(rows[2]!).getByText('$42.15')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      'Equity Research Coverage (synthetic data)',
    );
    expect(screen.getByRole('contentinfo')).toHaveTextContent(/not investment advice/i);
    expect(companyCalls(calls)).toEqual(['/api/v1/companies']);
  });

  it.each(contractExampleNames('/api/v1/environment', 200))(
    'renders the environment badge from the %s example',
    async (name) => {
      const example = contractExample('/api/v1/environment', 200, name);
      const env = example.body as EnvironmentInfo;
      mockApi({ ...defaultRoutes(), '/api/v1/environment': example });
      render(<App />);

      const badge = await screen.findByText(
        `${env.environment.toUpperCase()} · ${env.databaseEngine} · ${env.datasetId}`,
      );
      expect(badge).toHaveClass(`env-${env.environment}`);
    },
  );

  it('shows "environment unknown" in a warning style when /environment fails', async () => {
    mockApi({
      ...defaultRoutes(),
      '/api/v1/environment': contractExample('/api/v1/environment', 500, 'internal'),
    });
    render(<App />);

    const badge = await screen.findByText(/environment unknown/);
    expect(badge).toHaveClass('env-unknown');
  });

  it('sends only the set filter and sort params when selections change', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(defaultRoutes());
    render(<App />);
    await findTable();

    await user.selectOptions(screen.getByLabelText('Sector'), 'Industrials');
    await waitFor(() => expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sector=Industrials'));

    await user.selectOptions(screen.getByLabelText('Rating'), 'BUY');
    await waitFor(() =>
      expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sector=Industrials&rating=BUY'),
    );

    await user.selectOptions(screen.getByLabelText('Sort by'), '-price');
    await waitFor(() =>
      expect(companyCalls(calls).at(-1)).toBe(
        '/api/v1/companies?sector=Industrials&rating=BUY&sort=-price',
      ),
    );

    await user.selectOptions(screen.getByLabelText('Sector'), 'All');
    await waitFor(() =>
      expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?rating=BUY&sort=-price'),
    );
  });

  it('submits and clears a search without resetting the other filters', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(defaultRoutes());
    render(<App />);
    await findTable();

    await user.selectOptions(screen.getByLabelText('Sector'), 'Industrials');
    await user.selectOptions(screen.getByLabelText('Sort by'), '-name');
    const search = screen.getByLabelText('Search by ticker or name');
    await user.type(search, '  aur  ');
    expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sector=Industrials&sort=-name');
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Search' }));
    await waitFor(() =>
      expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sector=Industrials&q=aur&sort=-name'),
    );
    expect(search).toHaveValue('aur');

    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    await waitFor(() =>
      expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sector=Industrials&sort=-name'),
    );
    expect(search).toHaveValue('');
    expect(screen.getByLabelText('Sector')).toHaveValue('Industrials');
    expect(screen.getByLabelText('Sort by')).toHaveValue('-name');
    expect(screen.queryByRole('button', { name: 'Clear search' })).not.toBeInTheDocument();
  });

  it('submits the search with Enter and shows the empty state for a search with no matches', async () => {
    const user = userEvent.setup();
    const { calls, routes } = mockApi(defaultRoutes());
    render(<App />);
    await findTable();

    routes['/api/v1/companies'] = contractExample('/api/v1/companies', 200, 'searchNoMatches');
    await user.type(screen.getByLabelText('Search by ticker or name'), 'zzz{Enter}');
    expect(await screen.findByText('No companies match these filters.')).toBeInTheDocument();
    expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?q=zzz');
  });

  it('offers exactly the contract enums plus "All" and toggles sort via column headers', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(defaultRoutes());
    render(<App />);
    await findTable();

    const options = (label: string) =>
      within(screen.getByLabelText(label))
        .getAllByRole('option')
        .map((o) => (o as HTMLOptionElement).value);
    expect(options('Sector')).toEqual(['', 'Consumer', 'Energy', 'Financials', 'Healthcare', 'Industrials', 'Technology']);
    expect(options('Rating')).toEqual(['', 'BUY', 'HOLD', 'SELL']);

    await user.click(screen.getByRole('button', { name: /^Name/ }));
    await waitFor(() => expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sort=name'));
    await user.click(await screen.findByRole('button', { name: /^Name/ }));
    await waitFor(() => expect(companyCalls(calls).at(-1)).toBe('/api/v1/companies?sort=-name'));
  });

  it('shows the empty state for the filteredEmpty example', async () => {
    mockApi({
      ...defaultRoutes(),
      '/api/v1/companies': contractExample('/api/v1/companies', 200, 'filteredEmpty'),
    });
    render(<App />);

    expect(await screen.findByText('No companies match these filters.')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
    expectRatingSummary(0, 0, 0);
  });

  it('updates rating counts with filtered responses and keeps them unchanged when sorted', async () => {
    const user = userEvent.setup();
    const mixed = contractExample('/api/v1/companies', 200, 'default');
    const mixedList = mixed.body as CompanyList;
    mixedList.items.push({ ...mixedList.items[0]!, ticker: 'SOLA', rating: 'SELL' });
    mixedList.count = mixedList.items.length;
    const sector = structuredClone(mixed);
    const sectorList = sector.body as CompanyList;
    sectorList.items = sectorList.items.filter((item) => item.sector === 'Industrials');
    sectorList.count = sectorList.items.length;
    const filtered = structuredClone(sector);
    const filteredList = filtered.body as CompanyList;
    filteredList.items = filteredList.items.filter((item) => item.rating === 'SELL');
    filteredList.count = filteredList.items.length;
    const { routes, calls } = mockApi({ ...defaultRoutes(), '/api/v1/companies': mixed });
    render(<App />);

    await findTable();
    expectRatingSummary(1, 1, 1);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(4);

    routes['/api/v1/companies'] = sector;
    await user.selectOptions(screen.getByLabelText('Sector'), 'Industrials');
    await waitFor(() => expectRatingSummary(1, 0, 1));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(3);

    routes['/api/v1/companies'] = filtered;
    await user.selectOptions(screen.getByLabelText('Rating'), 'SELL');
    await waitFor(() => expectRatingSummary(0, 0, 1));
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
    expect(within(screen.getByRole('table')).getByText('SOLA')).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('Sort by'), '-price');
    await waitFor(() => expect(companyCalls(calls)).toHaveLength(4));
    await findTable();
    expectRatingSummary(0, 0, 1);
    expect(within(screen.getByRole('table')).getAllByRole('row')).toHaveLength(2);
  });

  it('hides the summary while loading and after an error, even after a successful response', async () => {
    const user = userEvent.setup();
    const { routes, fetchMock } = mockApi(defaultRoutes());
    render(<App />);
    await findTable();
    expectRatingSummary(1, 1, 0);

    fetchMock.mockImplementationOnce(() => new Promise<Response>(() => {}));
    await user.selectOptions(screen.getByLabelText('Sector'), 'Industrials');
    expect(screen.getByText('Loading coverage…')).toBeInTheDocument();
    expect(screen.queryByLabelText('Rating breakdown')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();

    routes['/api/v1/companies'] = new TypeError('Failed to fetch');
    await user.selectOptions(screen.getByLabelText('Rating'), 'BUY');
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(screen.queryByLabelText('Rating breakdown')).not.toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });

  it('maps the 400 INVALID_PARAMETER example to a friendly message with field errors', async () => {
    mockApi({
      ...defaultRoutes(),
      '/api/v1/companies': contractExample('/api/v1/companies', 400, 'invalidSector'),
    });
    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('The backend rejected the request parameters.');
    expect(alert).toHaveTextContent(
      'sector: Must be one of: Consumer, Energy, Financials, Healthcare, Industrials, Technology.',
    );
  });

  it('maps the 500 INTERNAL_ERROR example to a friendly message', async () => {
    mockApi({
      ...defaultRoutes(),
      '/api/v1/companies': contractExample('/api/v1/companies', 500, 'internal'),
    });
    render(<App />);

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The backend hit an unexpected error. Please try again.',
    );
  });

  it('shows the backend-unreachable message on network failure and recovers on retry', async () => {
    const user = userEvent.setup();
    const { routes } = mockApi({
      ...defaultRoutes(),
      '/api/v1/companies': new TypeError('Failed to fetch'),
    });
    render(<App />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(BACKEND_UNREACHABLE_MESSAGE);

    routes['/api/v1/companies'] = contractExample('/api/v1/companies', 200, 'default');
    await user.click(within(alert).getByRole('button', { name: 'Retry' }));
    expect(await findTable()).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('opens the detail panel with the aurora example and closes it', async () => {
    const user = userEvent.setup();
    const { calls } = mockApi(defaultRoutes());
    window.history.replaceState(null, '', '/?source=research#coverage');
    render(<App />);
    await findTable();

    await user.selectOptions(screen.getByLabelText('Sector'), 'Industrials');
    await findTable();
    await user.click(screen.getByRole('button', { name: 'View details for AURX' }));
    expect(window.location.search).toBe('?source=research&ticker=AURX');
    expect(window.location.hash).toBe('#coverage');
    expect(screen.getByLabelText('Sector')).toHaveValue('Industrials');
    const panel = await screen.findByRole('complementary', { name: 'Company detail for AURX' });
    expect(await within(panel).findByText('Dana Synthetic')).toBeInTheDocument();
    expect(within(panel).getByRole('heading', { level: 2 })).toHaveTextContent('Aurora Robotics (AURX)');
    expect(panel).toHaveTextContent('2024-03-04');
    expect(panel).toHaveTextContent('Fictional warehouse-automation vendor with expanding service margins.');
    expect(panel).toHaveTextContent('$84.20 USD');
    expect(panel).toHaveTextContent('$101.00 USD');
    const history = within(panel).getByRole('list', { name: 'Rating history' });
    expect(within(history).getAllByRole('listitem')).toHaveLength(3);
    expect(history).toHaveTextContent('Upgrade to BUY');
    expect(history).toHaveTextContent('Upgrade to HOLD');
    expect(history).toHaveTextContent('$101.00');
    expect(calls).toContain('/api/v1/companies/AURX');

    await user.click(within(panel).getByRole('button', { name: 'Close company detail' }));
    expect(screen.queryByRole('complementary')).not.toBeInTheDocument();
    expect(window.location.search).toBe('?source=research');
    expect(window.location.hash).toBe('#coverage');
    expect(screen.getByLabelText('Sector')).toHaveValue('Industrials');
  });

  it('shows rating-history loading independently of the company detail', async () => {
    window.history.replaceState(null, '', '/?ticker=AURX');
    mockApi({
      ...defaultRoutes(),
      '/api/v1/companies/AURX/history': new Promise(() => {}),
    });
    render(<App />);

    const panel = await screen.findByRole('complementary', { name: 'Company detail for AURX' });
    expect(await within(panel).findByText('Dana Synthetic')).toBeInTheDocument();
    expect(within(panel).getByText('Loading rating history…')).toHaveAttribute('role', 'status');
    expect(within(panel).getByText('Fictional warehouse-automation vendor with expanding service margins.'))
      .toBeInTheDocument();
  });

  it('shows an isolated rating-history error while keeping company details visible', async () => {
    window.history.replaceState(null, '', '/?ticker=AURX');
    mockApi({
      ...defaultRoutes(),
      '/api/v1/companies/AURX/history': contractExample(
        '/api/v1/companies/{ticker}/history',
        500,
        'internal',
      ),
    });
    render(<App />);

    const panel = await screen.findByRole('complementary', { name: 'Company detail for AURX' });
    expect(await within(panel).findByText('Dana Synthetic')).toBeInTheDocument();
    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'The backend hit an unexpected error. Please try again.',
    );
    expect(within(panel).getByText('Fictional warehouse-automation vendor with expanding service margins.'))
      .toBeInTheDocument();
    expect(within(panel).getByRole('heading', { name: 'Rating history' })).toBeInTheDocument();
  });

  it('opens a direct link even when the company is absent from the coverage results', async () => {
    window.history.replaceState(null, '', '/?ticker=AURX');
    const { calls } = mockApi({
      ...defaultRoutes(),
      '/api/v1/companies': contractExample('/api/v1/companies', 200, 'filteredEmpty'),
    });
    render(<App />);

    expect(await screen.findByText('No companies match these filters.')).toBeInTheDocument();
    const panel = await screen.findByRole('complementary', { name: 'Company detail for AURX' });
    expect(await within(panel).findByText('Dana Synthetic')).toBeInTheDocument();
    expect(calls).toContain('/api/v1/companies/AURX');
  });

  it.each(['', 'aurx', 'AB1', 'ABCDEF', '../A'])(
    'dismisses invalid ticker %j without requesting company detail',
    async (ticker) => {
      const user = userEvent.setup();
      const params = new URLSearchParams({ source: 'research', ticker });
      window.history.replaceState(null, '', `/?${params}`);
      const { calls } = mockApi(defaultRoutes());
      render(<App />);

      expect(await findTable()).toBeInTheDocument();
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent('Ticker must be 1–5 uppercase letters');
      expect(calls.filter((url) => url.startsWith('/api/v1/companies/'))).toEqual([]);
      await user.click(within(alert).getByRole('button', { name: 'Dismiss' }));
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
      expect(window.location.search).toBe('?source=research');
    },
  );

  it('restores panel state on browser navigation', async () => {
    const { calls } = mockApi(defaultRoutes());
    render(<App />);
    await findTable();

    window.history.pushState(null, '', '/?ticker=AURX');
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(await screen.findByRole('complementary', { name: 'Company detail for AURX' })).toBeInTheDocument();
    window.history.pushState(null, '', '/');
    window.dispatchEvent(new PopStateEvent('popstate'));
    await waitFor(() => expect(screen.queryByRole('complementary')).not.toBeInTheDocument());
    expect(calls).toContain('/api/v1/companies/AURX');
  });

  it('maps the 404 COMPANY_NOT_FOUND example to a friendly message in the detail panel', async () => {
    window.history.replaceState(null, '', '/?ticker=ZZZZ');
    const { calls } = mockApi({
      ...defaultRoutes(),
      '/api/v1/companies/ZZZZ': contractExample('/api/v1/companies/{ticker}', 404, 'notFound'),
    });
    render(<App />);

    expect(await findTable()).toBeInTheDocument();
    const panel = await screen.findByRole('complementary');
    expect(await within(panel).findByRole('alert')).toHaveTextContent(
      'No company with ticker ZZZZ exists in the current dataset.',
    );
    expect(calls).toContain('/api/v1/companies/ZZZZ');
    expect(screen.getByRole('table')).toBeInTheDocument();
  });

  it('renders large money strings exactly as received, never via float', async () => {
    const list = contractExample('/api/v1/companies', 200, 'default');
    const items = (list.body as CompanyList).items;
    items[0]!.price = '1000000.10';
    items[0]!.targetPrice = '9999999999.99';
    items[1]!.price = '0.50';
    mockApi({ ...defaultRoutes(), '/api/v1/companies': list });
    render(<App />);
    await findTable();

    expect(screen.getByText('$1000000.10')).toBeInTheDocument();
    expect(screen.getByText('$9999999999.99')).toBeInTheDocument();
    expect(screen.getByText('$0.50')).toBeInTheDocument();
  });
});
