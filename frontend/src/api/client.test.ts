import { describe, expect, it } from 'vitest';
import { contractExample, mockApi } from '../test/contract';
import {
  ApiError,
  NetworkError,
  buildQuery,
  getCompany,
  getHealth,
  getRatingHistory,
  listCompanies,
} from './client';

describe('api client', () => {
  it('builds query strings only from set parameters', () => {
    expect(buildQuery()).toBe('');
    expect(buildQuery({ sector: undefined, rating: undefined, sort: undefined })).toBe('');
    expect(buildQuery({ rating: 'SELL' })).toBe('?rating=SELL');
    expect(buildQuery({ sector: 'Energy', rating: 'HOLD', sort: '-targetPrice' })).toBe(
      '?sector=Energy&rating=HOLD&sort=-targetPrice',
    );
    expect(buildQuery({ q: 'AT&T 50%', sector: 'Energy' })).toBe('?sector=Energy&q=AT%26T+50%25');
  });

  it('parses problem+json into ApiError with status, code, detail and errors', async () => {
    mockApi({ '/api/v1/companies/AB1': contractExample('/api/v1/companies/{ticker}', 400, 'invalidTicker') });
    const error = await getCompany('AB1').catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 400,
      code: 'INVALID_PARAMETER',
      detail: 'One or more request parameters are invalid.',
      errors: [{ parameter: 'ticker', message: 'Must match ^[A-Z]{1,5}$.' }],
    });
  });

  it('distinguishes network failures and proxy 5xx without a problem body from API errors', async () => {
    const { routes } = mockApi({ '/api/v1/companies': new TypeError('Failed to fetch') });
    await expect(listCompanies()).rejects.toBeInstanceOf(NetworkError);

    routes['/api/v1/companies'] = { status: 502, contentType: 'text/plain', body: '' };
    await expect(listCompanies()).rejects.toBeInstanceOf(NetworkError);
  });

  it('treats the contract 503 health example as a result, not an error', async () => {
    mockApi({ '/api/v1/health': contractExample('/api/v1/health', 503, 'down') });
    await expect(getHealth()).resolves.toEqual({ status: 'DOWN', database: 'DOWN' });
  });

  it('fetches a ticker rating history from its contract endpoint', async () => {
    const history = contractExample('/api/v1/companies/{ticker}/history', 200, 'aurora');
    const { calls } = mockApi({ '/api/v1/companies/AURX/history': history });
    await expect(getRatingHistory('AURX')).resolves.toEqual(history.body);
    expect(calls).toEqual(['/api/v1/companies/AURX/history']);
  });
});
