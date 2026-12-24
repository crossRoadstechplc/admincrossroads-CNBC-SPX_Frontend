import { Link, type Href } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MENU } from '@/constants/menu';
import { APP_NAME, Colors, Layout, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { useTopics } from '@/hooks/use-topics';

import { AppText } from './ui/text';

export function AppFooter() {
  const insets = useSafeAreaInsets();
  const { topics } = useTopics();
  const desktop = useBreakpoint() === 'desktop';
  const onNavy = { dataSet: { surface: 'navy' } };
  return (
    <View role="contentinfo" {...onNavy} style={[styles.footer, { paddingBottom: insets.bottom + Spacing.lg }]}>
      <View style={styles.inner}>
        <View style={[styles.columns, desktop && styles.columnsWide]}>
          {topics && topics.length > 0 && (
            <Column
              title="News"
              links={topics.map(({ slug, name }) => ({
                href: { pathname: '/topic/[slug]', params: { slug } } as const,
                label: name,
              }))}
            />
          )}
          <Column title="More" links={[...MENU, { href: '/search', label: 'Search' }]} />
        </View>
        <View style={styles.end}>
          <AppText variant="meta" color={Colors.mutedOnPrimary}>
            {APP_NAME}
          </AppText>
          {/* Google requires the homepage to link to the privacy policy. */}
          <View role="navigation" aria-label="Privacy and terms" style={styles.links}>
            <FooterLink href="/privacy" label="Privacy policy" />
            <FooterLink href="/terms" label="Terms of use" />
          </View>
        </View>
      </View>
    </View>
  );
}

function Column({ title, links }: { title: string; links: { href: Href; label: string }[] }) {
  return (
    <View role="navigation" aria-label={`${title}, bottom of the page`} style={styles.column}>
      <AppText variant="label" color={Colors.onPrimary}>
        {title}
      </AppText>
      <View style={styles.links}>
        {links.map(({ href, label }) => (
          <FooterLink key={label} href={href} label={label} />
        ))}
      </View>
    </View>
  );
}

function FooterLink({ href, label }: { href: Href; label: string }) {
  return (
    <Link href={href} style={styles.link}>
      <AppText variant="small" color={Colors.mutedOnPrimary}>
        {label}
      </AppText>
    </Link>
  );
}

const styles = StyleSheet.create({
  footer: { backgroundColor: Colors.primary, borderTopWidth: 4, borderTopColor: Colors.accent },
  inner: {
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    gap: Spacing.lg,
  },
  columns: { gap: Spacing.md },
  columnsWide: { flexDirection: 'row', gap: 80 },
  column: { gap: Spacing.xs },
  links: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.lg },
  end: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.lg },
  // 44px high for touch: 20 of text and 12 on both sides.
  link: { paddingVertical: 12, minWidth: 44 },
});
