import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import type { TokenStore } from './token-store';

const TOKEN = 'cnbc-spx.token';

/** Earlier versions kept the token in AsyncStorage, which is not encrypted. If the move fails, the next start tries again. */
async function moveOldToken() {
  const old = await AsyncStorage.getItem(TOKEN);
  if (!old) return;
  if (!(await SecureStore.getItemAsync(TOKEN))) await SecureStore.setItemAsync(TOKEN, old);
  await AsyncStorage.removeItem(TOKEN);
}

let moved: Promise<void> | undefined;
const ready = () => (moved ??= moveOldToken().catch(() => {}));

/** Keychain on iOS, encrypted with the Keystore on Android. */
export const tokenStore: TokenStore = {
  async get() {
    await ready();
    // Unreadable, for example after restoring a backup on another phone, is the same as being logged out.
    return SecureStore.getItemAsync(TOKEN).catch(() => null);
  },
  async set(token) {
    await ready();
    if (token) await SecureStore.setItemAsync(TOKEN, token);
    else await SecureStore.deleteItemAsync(TOKEN);
  },
  announce() {},
  subscribe: () => () => {},
};
