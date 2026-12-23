import { ApiError, type Api } from '../types';
import { createApi } from './create-api';
import { tokenStore } from './token-store';

function getBaseUrl(): string {
  const url = process.env.EXPO_PUBLIC_API_URL;
  if (!url) throw new ApiError('unknown', 'The app is not configured. EXPO_PUBLIC_API_URL is missing.');
  return url.replace(/\/$/, '');
}

export const api: Api = createApi(getBaseUrl, tokenStore);
