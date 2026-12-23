import type { SupportedStorage } from '@supabase/supabase-js';

/** On the web, Supabase already uses localStorage. */
export const authStorage: SupportedStorage | undefined = undefined;
