import { ApiError, type ApiErrorCode } from '../types';

const CODES: ApiErrorCode[] = ['unauthorized', 'forbidden', 'not_found', 'invalid', 'rate_limited', 'blocked', 'unknown'];
const BY_STATUS: Record<number, ApiErrorCode> = {
  400: 'invalid', 401: 'unauthorized', 403: 'forbidden', 404: 'not_found', 413: 'invalid', 429: 'rate_limited',
};

/** The server writes its messages for people. Anything else, such as a proxy's error page, is never shown. */
export function toApiError(status: number, text: string): ApiError {
  try {
    const { code, message } = JSON.parse(text) as { code?: ApiErrorCode; message?: string };
    if (code && CODES.includes(code) && message) return new ApiError(code, message);
  } catch {
    // Not from our server.
  }
  if (status >= 500) return new ApiError('unknown', 'The service is not available right now. Please try again in a minute.');
  return new ApiError(BY_STATUS[status] ?? 'unknown', 'Something went wrong. Please try again.');
}

export const networkError = () =>
  new ApiError('network', 'Could not reach the server. Check your connection and try again.');
