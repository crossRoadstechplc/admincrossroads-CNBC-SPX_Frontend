import AsyncStorage from '@react-native-async-storage/async-storage';
import type { SupportedStorage } from '@supabase/supabase-js';

export const authStorage: SupportedStorage | undefined = AsyncStorage;
