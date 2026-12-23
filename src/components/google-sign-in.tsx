import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, GoogleBrand, Layout, Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';

import { AppText } from './ui/text';

/** Google's own mark. Their branding rules do not allow changing its shape or colours. */
const GOOGLE_LOGO = require('@/assets/brand/google-g.svg');

/** "Continue with Google" and the "or" line under it. Absent unless the server has Google sign-in switched on. */
export function GoogleSignIn({
  next,
  disabled,
  onStart,
  onError,
}: {
  next: string;
  disabled: boolean;
  onStart: () => void;
  onError: (message: string) => void;
}) {
  const [available, setAvailable] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    api.getSignInOptions().then(
      ({ google }) => active && setAvailable(google),
      () => {}, // The email form does not depend on this.
    );
    return () => {
      active = false;
    };
  }, []);

  async function start() {
    // A second tap can arrive before the button is drawn as disabled.
    if (busy.current) return;
    busy.current = true;
    setLeaving(true);
    onStart();
    try {
      // Ends when the browser sheet closes. After a login the page moves on by itself; after a cancel nothing changes.
      await api.signInWithGoogle(next);
    } catch (error) {
      onError(errorMessage(error));
    } finally {
      busy.current = false;
      setLeaving(false);
    }
  }

  if (!available) return null;
  const off = disabled || leaving;
  return (
    <View style={styles.wrap}>
      <Pressable
        role="button"
        aria-disabled={off || undefined}
        aria-busy={leaving || undefined}
        disabled={off}
        onPress={() => void start()}
        style={(state) => [
          styles.button,
          state.pressed && !off && styles.hovered,
          off && styles.off,
        ]}>
        {leaving ? <ActivityIndicator size="small" color={GoogleBrand.text} /> : <Image source={GOOGLE_LOGO} style={styles.logo} />}
        <AppText variant="label" color={GoogleBrand.text} style={styles.label}>
          Continue with Google
        </AppText>
      </Pressable>
      <View style={styles.or}>
        <View style={styles.line} />
        <AppText variant="small">or</AppText>
        <View style={styles.line} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.md },
  button: {
    minHeight: Layout.touch,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    borderWidth: 1,
    borderColor: GoogleBrand.stroke,
    borderRadius: Radius,
    backgroundColor: GoogleBrand.fill,
  },
  hovered: { boxShadow: `0 1px 3px ${Colors.inputBorder}` },
  off: { opacity: 0.55 },
  logo: { width: 20, height: 20 },
  label: { fontFamily: Fonts.medium },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: Colors.border },
});
