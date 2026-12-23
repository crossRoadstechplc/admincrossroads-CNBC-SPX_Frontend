import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, GoogleBrand, Layout, Radius, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';

import { AppText } from './ui/text';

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

  useEffect(() => {
    let active = true;
    api.getSignInOptions().then(
      ({ google }) => active && setAvailable(google),
      () => {}, // The email form does not depend on this.
    );
    // Going back from Google can restore this page exactly as it was left.
    const restored = () => setLeaving(false);
    window.addEventListener('pageshow', restored);
    return () => {
      active = false;
      window.removeEventListener('pageshow', restored);
    };
  }, []);

  async function start() {
    setLeaving(true);
    onStart();
    try {
      await api.signInWithGoogle(next);
      // The browser is now on its way to Google, so the button stays disabled.
    } catch (error) {
      setLeaving(false);
      onError(errorMessage(error));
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
          (state.pressed || (state as { hovered?: boolean }).hovered) && !off && styles.hovered,
          off && styles.off,
        ]}>
        {leaving ? <ActivityIndicator size="small" color={GoogleBrand.text} /> : <GoogleLogo />}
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

/** Google's own mark. Their branding rules do not allow changing its shape or colours. */
function GoogleLogo() {
  return (
    <svg width={20} height={20} viewBox="0 0 48 48" aria-hidden="true" style={{ flexShrink: 0 }}>
      <path
        fill={GoogleBrand.red}
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill={GoogleBrand.blue}
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill={GoogleBrand.yellow}
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill={GoogleBrand.green}
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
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
  label: { fontFamily: Fonts.medium },
  or: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  line: { flex: 1, height: 1, backgroundColor: Colors.border },
});
