import { ApiError } from '@/lib/types';

/** ApiError messages are written to be shown; anything else is not. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';
}
