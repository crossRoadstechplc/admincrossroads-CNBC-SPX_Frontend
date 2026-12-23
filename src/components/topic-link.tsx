import { Link, type Href } from 'expo-router';
import { StyleSheet } from 'react-native';

import { Colors } from '@/constants/theme';
import { useTopics } from '@/hooks/use-topics';
import type { TopicSlug } from '@/lib/types';

import { AppText } from './ui/text';

/** The line above a page's headline that leads to its topic, or to another section. */
export function TopicLink(props: { topic: TopicSlug | null } | { href: Href; label: string }) {
  const { nameOf } = useTopics();
  const label = 'label' in props ? props.label : nameOf(props.topic);
  if (!label) return null;
  const href: Href = 'href' in props ? props.href : { pathname: '/topic/[slug]', params: { slug: props.topic! } };
  return (
    <Link href={href} style={styles.link}>
      <AppText variant="label" color={Colors.link}>
        {label}
      </AppText>
    </Link>
  );
}

const styles = StyleSheet.create({
  // 44px high for touch, without adding that much space to the page.
  link: { alignSelf: 'flex-start', paddingVertical: 12, marginVertical: -10 },
});
