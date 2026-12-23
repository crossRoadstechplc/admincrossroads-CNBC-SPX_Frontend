import { ApiError } from '../types';

/** Accepts only a path inside this app, so a link cannot send people to another site after signing in. */
export function requireInAppPath(path: string): string {
  // Browsers treat a backslash as a slash and drop control characters, so "/\\host" would leave the app.
  if (!/^\/(?!\/)[^\\\u0000-\u001f\u007f]*$/.test(path) || path.split(/[?#]/)[0].includes('//')) {
    throw new ApiError('invalid', 'That page cannot be opened after signing in.');
  }
  return path;
}
