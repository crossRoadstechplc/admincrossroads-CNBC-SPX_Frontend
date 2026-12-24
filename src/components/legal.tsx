import { Link, type Href } from 'expo-router';
import { Children, type ReactNode } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { CONTACT_EMAIL, UPDATED } from '@/constants/legal';
import { Colors, Layout, Spacing } from '@/constants/theme';

import { Band, Screen } from './screen';
import { PageIntro } from './ui/page-intro';
import { AppText } from './ui/text';

/** The privacy policy and the terms of use. */
export function LegalPage({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Screen title={title} width="full" top={<PageIntro title={title} text={text} />}>
      <Band>
        <View style={styles.page}>
          <AppText variant="small">Last updated: {UPDATED}</AppText>
          {children}
        </View>
      </Band>
    </Screen>
  );
}

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="heading" level={2}>
        {title}
      </AppText>
      {children}
    </View>
  );
}

/** Makes a real <p>. React Native's own types and platforms do not know this role. */
const PARAGRAPH = Platform.OS === 'web' ? ({ role: 'paragraph' } as object) : null;

export function P({ children }: { children: ReactNode }) {
  return <AppText {...PARAGRAPH}>{children}</AppText>;
}

/** Each child is one item. */
export function List({ children }: { children: ReactNode }) {
  return (
    <View role="list" style={styles.list}>
      {Children.map(children, (item) => (
        <View role="listitem" style={styles.item}>
          <View style={styles.bullet} />
          <AppText style={styles.itemText}>{item}</AppText>
        </View>
      ))}
    </View>
  );
}

/** A link inside a sentence. Other websites open in a new tab. */
export function TextLink({ href, children }: { href: Href; children: ReactNode }) {
  const outside = typeof href === 'string' && href.startsWith('https:');
  return (
    <Link href={href} {...(outside && { target: '_blank', rel: 'noopener noreferrer' })} style={styles.link}>
      {children}
    </Link>
  );
}

export function ContactEmail() {
  return <TextLink href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</TextLink>;
}

const styles = StyleSheet.create({
  page: { maxWidth: Layout.form, gap: Spacing.lg },
  section: { gap: 12, marginTop: Spacing.sm },
  list: { gap: Spacing.sm },
  item: { flexDirection: 'row', gap: 12 },
  bullet: { width: 6, height: 6, marginTop: 10, backgroundColor: Colors.primary },
  itemText: { flex: 1 },
  // The padding makes the link easier to tap. In running text it does not move the lines.
  link: { color: Colors.link, textDecorationLine: 'underline', paddingVertical: 4 },
});
