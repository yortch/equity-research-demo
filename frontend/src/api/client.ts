import type { components, operations } from './schema';

type Schemas = components['schemas'];

export type Sector = Schemas['Sector'];
export type Rating = Schemas['Rating'];
export type SortKey = Schemas['SortKey'];
export type Money = Schemas['Money'];
export type CompanySummary = Schemas['CompanySummary'];
export type CompanyDetail = Schemas['CompanyDetail'];
export type CompanyList = Schemas['CompanyList'];
export type RatingHistory = Schemas['RatingHistory'];
export type EnvironmentInfo = Schemas['EnvironmentInfo'];
export type Health = Schemas['Health'];
export type Problem = Schemas['Problem'];
export type ProblemCode = Problem['code'];
export type FieldError = Problem['errors'][number];
export type ListCompaniesQuery = NonNullable<operations['listCompanies']['parameters']['query']>;

/** Compile-time exhaustive: adding/removing an enum value in the contract breaks the build. */
function enumValues<T extends string>() {
  return <const A extends readonly T[]>(
    values: A & ([T] extends [A[number]] ? unknown : 'missing enum value'),
  ): A => values;
}

export const SECTORS = enumValues<Sector>()([
  'Consumer',
  'Energy',
  'Financials',
  'Healthcare',
  'Industrials',
  'Technology',
] as const);

export const RATINGS = enumValues<Rating>()(['BUY', 'HOLD', 'SELL'] as const);

export const SORT_KEYS = enumValues<SortKey>()([
  'ticker',
  '-ticker',
  'name',
  '-name',
  'price',
  '-price',
  'targetPrice',
  '-targetPrice',
] as const);

export const DEFAULT_SORT: SortKey = 'ticker';

export const MAX_SEARCH_LENGTH = 80;

export const API_BASE_PATH = '/api/v1';

/** The backend answered with an error (ideally an RFC 9457 problem+json body). */
export class ApiError extends Error {
  readonly kind = 'api' as const;
  readonly status: number;
  /** Stable machine-readable code from the contract, or UNEXPECTED_RESPONSE for non-problem bodies. */
  readonly code: ProblemCode | 'UNEXPECTED_RESPONSE';
  readonly detail: string;
  readonly errors: FieldError[];

  constructor(status: number, code: ApiError['code'], detail: string, errors: FieldError[] = []) {
    super(`${code} (HTTP ${status}): ${detail}`);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.detail = detail;
    this.errors = errors;
  }
}

/** The backend could not be reached at all (fetch rejected, or the dev proxy reported it down). */
export class NetworkError extends Error {
  readonly kind = 'network' as const;

  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'NetworkError';
  }
}

export type ClientError = ApiError | NetworkError;

export function isClientError(error: unknown): error is ClientError {
  return error instanceof ApiError || error instanceof NetworkError;
}

const PROBLEM_CODES: readonly ProblemCode[] = [
  'INVALID_PARAMETER',
  'COMPANY_NOT_FOUND',
  'NOT_FOUND',
  'INTERNAL_ERROR',
];

function isProblem(body: unknown): body is Problem {
  if (typeof body !== 'object' || body === null) return false;
  const candidate = body as Partial<Problem>;
  return (
    typeof candidate.code === 'string' &&
    (PROBLEM_CODES as readonly string[]).includes(candidate.code) &&
    typeof candidate.status === 'number'
  );
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/** Statuses that the Vite dev proxy (or another gateway) uses when the backend is down. */
const GATEWAY_FAILURE_STATUSES = new Set([500, 502, 503, 504]);

async function toError(response: Response): Promise<ClientError> {
  const contentType = response.headers.get('content-type') ?? '';
  if (contentType.includes('json')) {
    let body: unknown;
    try {
      body = await response.json();
    } catch {
      body = undefined;
    }
    if (isProblem(body)) {
      return new ApiError(response.status, body.code, body.detail ?? '', body.errors ?? []);
    }
  }
  if (GATEWAY_FAILURE_STATUSES.has(response.status)) {
    // A 5xx without a problem body comes from a proxy, not from the backend itself.
    return new NetworkError(`Backend unreachable (HTTP ${response.status} without problem body)`);
  }
  return new ApiError(
    response.status,
    'UNEXPECTED_RESPONSE',
    `Unexpected HTTP ${response.status} response from the backend.`,
  );
}

interface RequestOptions {
  signal?: AbortSignal;
  /** Non-2xx statuses whose JSON body is a valid, typed result (e.g. 503 from /health). */
  acceptStatuses?: number[];
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE_PATH}${path}`, {
      headers: { Accept: 'application/json, application/problem+json' },
      signal: options.signal,
    });
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new NetworkError('Network request failed', { cause: error });
  }
  const accepted =
    response.ok ||
    (options.acceptStatuses?.includes(response.status) === true &&
      (response.headers.get('content-type') ?? '').includes('application/json'));
  if (!accepted) {
    throw await toError(response);
  }
  try {
    return (await response.json()) as T;
  } catch (error) {
    if (isAbort(error)) throw error;
    throw new ApiError(response.status, 'UNEXPECTED_RESPONSE', 'The backend returned invalid JSON.');
  }
}

/** Builds a query string containing only parameters that are actually set. */
export function buildQuery(query: ListCompaniesQuery = {}): string {
  const params = new URLSearchParams();
  for (const key of ['sector', 'rating', 'q', 'sort'] as const) {
    const value: string | null | undefined = query[key];
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, value);
    }
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

export function listCompanies(
  query: ListCompaniesQuery = {},
  signal?: AbortSignal,
): Promise<CompanyList> {
  return request<CompanyList>(`/companies${buildQuery(query)}`, { signal });
}

export function getCompany(ticker: string, signal?: AbortSignal): Promise<CompanyDetail> {
  return request<CompanyDetail>(`/companies/${encodeURIComponent(ticker)}`, { signal });
}

export function getRatingHistory(ticker: string, signal?: AbortSignal): Promise<RatingHistory> {
  return request<RatingHistory>(`/companies/${encodeURIComponent(ticker)}/history`, { signal });
}

export function getEnvironment(signal?: AbortSignal): Promise<EnvironmentInfo> {
  return request<EnvironmentInfo>('/environment', { signal });
}

export function getHealth(signal?: AbortSignal): Promise<Health> {
  return request<Health>('/health', { signal, acceptStatuses: [503] });
}

/** Money is a contract string with exactly two fraction digits; display it verbatim. */
export function formatMoney(value: Money): string {
  return `$${value}`;
}
