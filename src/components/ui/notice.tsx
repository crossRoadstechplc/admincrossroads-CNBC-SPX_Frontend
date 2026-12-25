import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

import { Button } from './button';
import { AppText } from './text';

/** An inline message. Errors interrupt screen readers, the rest is announced politely. */
export function Notice({
  tone = 'info',
  announce = true,
  children,
}: {
  tone?: 'info' | 'error';
  /** Set to false inside an area that already announces its changes. */
  announce?: boolean;
  children: ReactNode;
}) {
  const error = tone === 'error';
  return (
    <View role={announce ? (error ? 'alert' : 'status') : undefined} style={[styles.notice, error && styles.error]}>
      <AppText variant="small" color={error ? Colors.destructiveStrong : Colors.text}>
        {children}
      </AppText>
    </View>
  );
}

/** Fills a page or section: loading, empty, or failed with a retry. */
export function StateBlock({
  title,
  level = 2,
  message,
  loading,
  onRetry,
  children,
}: {
  title?: string;
  /** 1 where the title is the page's only heading. */
  level?: 1 | 2;
  message?: string;
  loading?: boolean;
  onRetry?: () => void;
  children?: ReactNode;
}) {
  return (
    <View style={styles.block} role={onRetry ? 'alert' : 'status'}>
      {loading && <ActivityIndicator color={Colors.primary} aria-label="Loading" />}
      {title && (
        <AppText variant="heading" level={level} style={styles.center}>
          {title}
        </AppText>
      )}
      {message && (
        <AppText variant="small" style={styles.center}>
          {message}
        </AppText>
      )}
      {onRetry && <Button label="Try again" variant="secondary" onPress={onRetry} />}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  notice: {
    backgroundColor: Colors.surface,
    borderLeftWidth: 4,
    borderLeftColor: Colors.primary,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  error: { backgroundColor: Colors.destructiveSurface, borderLeftColor: Colors.destructiveStrong },
  block: { alignItems: 'center', justifyContent: 'center', gap: 12, paddingVertical: Spacing.xxl },
  center: { textAlign: 'center', maxWidth: 440 },
});
