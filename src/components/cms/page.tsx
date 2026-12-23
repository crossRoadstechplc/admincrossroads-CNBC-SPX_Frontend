import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PageTitle } from '@/components/page-title';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { Colors, Layout, Spacing } from '@/constants/theme';
import { useShortWindow } from '@/hooks/use-breakpoint';

/** An admin page beside the menu: heading, one line of explanation, content, and a bar that stays in view. */
export function CmsPage({
  title,
  intro,
  action,
  footer,
  narrow,
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  /** Stays at the bottom of the screen, for saving long forms. On low windows it comes after the form instead. */
  footer?: ReactNode;
  narrow?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const short = useShortWindow();
  const bar = footer && (
    <View role="region" aria-label="Save" style={[styles.footer, { paddingBottom: insets.bottom }]}>
      <View style={styles.footerInner}>{footer}</View>
    </View>
  );
  return (
    <>
      <PageTitle>{title}</PageTitle>
      <ScrollView
        style={styles.scroll}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={footer ? null : { paddingBottom: insets.bottom }}>
        <View role="main" style={[styles.body, narrow && styles.narrow]}>
          <View style={styles.top}>
            <SectionTitle level={1} action={action}>
              {title}
            </SectionTitle>
            {intro && <AppText variant="small">{intro}</AppText>}
          </View>
          {children}
        </View>
        {short && bar}
      </ScrollView>
      {!short && bar}
    </>
  );
}

/** A titled part of an admin page. */
export function Section({
  title,
  intro,
  action,
  children,
}: {
  title: string;
  intro?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionTop}>
        <View style={styles.sectionText}>
          <AppText variant="heading" level={2}>
            {title}
          </AppText>
          {intro && <AppText variant="small">{intro}</AppText>}
        </View>
        {action}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: Colors.background },
  body: {
    width: '100%',
    maxWidth: 1080,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
    gap: Spacing.lg,
    alignSelf: 'center',
  },
  narrow: { maxWidth: Layout.form },
  top: { gap: Spacing.xs },
  section: { gap: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.lg },
  sectionTop: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  sectionText: { flexGrow: 1, flexShrink: 1, flexBasis: 220, gap: 2 },
  footer: { borderTopWidth: 1, borderTopColor: Colors.inputBorder, backgroundColor: Colors.background },
  footerInner: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: 12,
    gap: Spacing.sm,
  },
});
