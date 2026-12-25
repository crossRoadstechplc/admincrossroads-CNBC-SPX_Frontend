import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Colors, Layout, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';

import { AppFooter } from './app-footer';
import { PageTitle } from './page-title';

// Read by global.css for the focus ring. dataSet is web only and missing from React Native's types.
const ON_NAVY = { dataSet: { surface: 'navy' } };

/** Scrolling page body under the header, centred at one of the layout widths. */
export function Screen({
  title,
  fullTitle,
  width = 'wide',
  band,
  top,
  children,
}: {
  title?: string;
  /** The whole title of the browser tab, instead of the title with the site's name behind it. */
  fullTitle?: string;
  /** `full` leaves the width and the spacing to the Bands inside. */
  width?: 'full' | 'wide' | 'reading' | 'form' | 'narrow';
  /** Shown above the body on a navy band as wide as the page. For the player. */
  band?: ReactNode;
  /** Shown above the body from edge to edge, such as a Band. */
  top?: ReactNode;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const desktop = useBreakpoint() === 'desktop';
  const admin = usePathname().startsWith('/admin');
  return (
    <>
      <PageTitle full={fullTitle}>{title}</PageTitle>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[styles.content, admin && { paddingBottom: insets.bottom }]}>
        <View role="main" style={styles.main}>
          {band && (
            <View {...ON_NAVY} style={[styles.band, desktop && styles.bandDesktop]}>
              <View style={styles.bandInner}>{band}</View>
            </View>
          )}
          {top}
          {children && (
            <View style={width === 'full' ? null : [styles.body, { maxWidth: Layout[width] }]}>{children}</View>
          )}
        </View>
        {!admin && <AppFooter />}
      </ScrollView>
    </>
  );
}

/** A part of the page with its own background from edge to edge, and its content at the page's width. */
export function Band({
  tone = 'plain',
  label,
  children,
}: {
  tone?: 'plain' | 'surface' | 'navy';
  /** Names the part for screen readers. */
  label?: string;
  children: ReactNode;
}) {
  const phone = useBreakpoint() === 'phone';
  return (
    <View
      {...(tone === 'navy' ? ON_NAVY : null)}
      role={label ? 'region' : undefined}
      aria-label={label}
      style={tone === 'navy' ? styles.navy : tone === 'surface' ? styles.surface : null}>
      <View style={[styles.section, phone && styles.sectionPhone]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Colors.background },
  // Keeps the footer at the bottom of short pages.
  content: { flexGrow: 1 },
  main: { flexGrow: 1 },
  band: { backgroundColor: Colors.primary },
  bandDesktop: { paddingVertical: Spacing.lg },
  bandInner: { width: '100%', maxWidth: Layout.player, alignSelf: 'center' },
  body: {
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
  },
  navy: { backgroundColor: Colors.primary },
  surface: { backgroundColor: Colors.surface },
  section: {
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 40,
    gap: Spacing.lg,
  },
  sectionPhone: { paddingVertical: 28 },
});
