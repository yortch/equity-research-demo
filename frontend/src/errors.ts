import { ApiError, NetworkError } from './api/client';

export const BACKEND_UNREACHABLE_MESSAGE = 'Cannot reach the backend. Is it running on port 8080?';

export interface FriendlyError {
  title: string;
  message: string;
  details: string[];
}

/** Maps client errors to user-facing text, branching on the stable problem `code`, never on prose. */
export function describeError(error: unknown, context: { ticker?: string } = {}): FriendlyError {
  if (error instanceof NetworkError) {
    return { title: 'Backend unreachable', message: BACKEND_UNREACHABLE_MESSAGE, details: [] };
  }
  if (error instanceof ApiError) {
    switch (error.code) {
      case 'INVALID_PARAMETER':
        return {
          title: 'Invalid request',
          message: 'The backend rejected the request parameters.',
          details: error.errors.map((e) => `${e.parameter}: ${e.message}`),
        };
      case 'COMPANY_NOT_FOUND':
        return {
          title: 'Company not found',
          message: context.ticker
            ? `No company with ticker ${context.ticker} exists in the current dataset.`
            : 'That company does not exist in the current dataset.',
          details: [],
        };
      case 'NOT_FOUND':
        return { title: 'Not found', message: 'The requested resource was not found.', details: [] };
      case 'INTERNAL_ERROR':
        return {
          title: 'Server error',
          message: 'The backend hit an unexpected error. Please try again.',
          details: [],
        };
      case 'UNEXPECTED_RESPONSE':
        return {
          title: 'Unexpected response',
          message: `The backend returned an unexpected response (HTTP ${error.status}).`,
          details: [],
        };
    }
  }
  return { title: 'Something went wrong', message: 'An unexpected error occurred.', details: [] };
}
