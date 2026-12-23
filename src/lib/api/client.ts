import { createClient, type SupabaseClient } from '@supabase/supabase-js';

import { ApiError } from '../types';
import { authStorage } from './auth-storage';

let client: SupabaseClient | null = null;

export function getConnection(): { url: string; key: string } {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new ApiError('unknown', 'The app is not configured. See .env.example.');
  return { url: url.replace(/\/$/, ''), key };
}

/** Created on first use, so importing the API never fails or touches browser storage during a static build. */
export function getClient(): SupabaseClient {
  if (client) return client;
  const { url, key } = getConnection();
  // PKCE returns a one-time code in the address after Google sign-in, rather than the session tokens themselves.
  client = createClient(url, key, { auth: { storage: authStorage, flowType: 'pkce' } });
  return client;
}
