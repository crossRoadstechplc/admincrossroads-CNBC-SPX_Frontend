import { ApiError, type ApiErrorCode } from '../types';

const RAISED: ApiErrorCode[] = ['unauthorized', 'forbidden', 'not_found', 'invalid', 'rate_limited', 'blocked'];

/** Constraint names from the migrations, with what the person should fix. */
const CONSTRAINTS: Record<string, string> = {
  content_title_check: 'The title must be between 1 and 200 characters.',
  content_one_video: 'Choose either a YouTube link or an uploaded video.',
  content_youtube_id_check: 'That is not a valid YouTube video.',
  content_video_path_key: 'That video is already used by another item.',
  content_public_complete: 'Public content needs a title, a synopsis and a transcript.',
};

const AUTH: Record<string, [ApiErrorCode, string]> = {
  invalid_credentials: ['unauthorized', 'The email or password is incorrect.'],
  email_not_confirmed: ['unauthorized', 'Please confirm your email address first.'],
  user_already_exists: ['invalid', 'An account with this email already exists.'],
  email_exists: ['invalid', 'An account with this email already exists.'],
  weak_password: ['invalid', 'Please choose a longer or stronger password.'],
  email_address_invalid: ['invalid', 'Please enter a valid email address.'],
  validation_failed: ['invalid', 'Please check your email and password.'],
  over_request_rate_limit: ['rate_limited', 'Too many attempts. Please wait a moment and try again.'],
  over_email_send_rate_limit: ['rate_limited', 'Too many attempts. Please wait a moment and try again.'],
};

interface RawError {
  message?: string;
  code?: string;
  details?: string | null;
  status?: number;
}

/** Turns any failure into an ApiError. Raw server text is never passed on. */
export function toApiError(error: unknown): ApiError {
  if (error instanceof ApiError) return error;
  const { message = '', code = '', details, status } = (error ?? {}) as RawError;

  // Raised on purpose by our database functions; the message is written for people.
  if (code.startsWith('PT') && RAISED.includes(details as ApiErrorCode)) {
    return new ApiError(details as ApiErrorCode, message);
  }
  if (AUTH[code]) return new ApiError(...AUTH[code]);
  if (status === 429) return new ApiError('rate_limited', 'Too many attempts. Please wait a moment and try again.');
  if (code === '42501') return new ApiError('forbidden', 'You are not allowed to do this.');
  if (code === 'PGRST116') return new ApiError('not_found', 'This item is no longer available.');
  if (code === 'PGRST301' || code === 'PGRST303' || status === 401) {
    return new ApiError('unauthorized', 'Your session has expired. Please sign in again.');
  }
  if (code === '23514' || code === '23505') {
    const name = Object.keys(CONSTRAINTS).find((c) => message.includes(`"${c}"`));
    return new ApiError('invalid', name ? CONSTRAINTS[name] : 'Please check the values and try again.');
  }
  if (code === '22P02' || code === '23502') return new ApiError('invalid', 'Please check the values and try again.');
  if (status === 0 || /failed to fetch|fetch failed|network request failed|load failed|networkerror/i.test(message)) {
    return new ApiError('network', 'Could not reach the server. Check your connection and try again.');
  }
  return new ApiError('unknown', 'Something went wrong. Please try again.');
}
