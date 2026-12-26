import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors, Fonts, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Homepage, TopicSlug } from '@/lib/types';

import { Band } from '../screen';
import { articleStory, StoryCard, videoStory } from '../stories';
import { LinkButton } from '../ui/button';
import { Icon } from '../ui/icon';
import type { IconProps } from '../ui/icon-types';
import { SectionTitle } from '../ui/section-title';
import { AppText } from '../ui/text';

/** Six stops on one line. The chosen one shows a video to watch, a story to read and a lesson to understand. */
export function FollowTheMoney({ topics }: { topics: Homepage['topics'] }) {
  const breakpoint = useBreakpoint();
  const phone = breakpoint === 'phone';
  const filled = topics.filter(({ video, article, explainer }) => video || article || explainer);
  const [chosen, setChosen] = useState<TopicSlug | null>(null);
  const current = filled.find(({ topic }) => topic.slug === chosen) ?? filled[0];
  if (!current) return null;

  const { topic, video, article, explainer } = current;
  const parts = [
    video && { key: 'watch', name: 'Watch', icon: 'play' as const, story: videoStory(video) },
    article && { key: 'read', name: 'Read', icon: 'read' as const, story: articleStory(article) },
    explainer && { key: 'understand', name: 'Understand', icon: 'learn' as const, story: articleStory(explainer) },
  ].filter((part) => part !== null);

  return (
    <Band label="Follow the money">
      <SectionTitle>Follow the money</SectionTitle>
      <View role="group" aria-label="Choose a topic" style={styles.stops}>
        {!phone && <View style={[styles.track, { left: `${50 / filled.length}%`, right: `${50 / filled.length}%` }]} />}
        {filled.map((item) => (
          <Stop
            key={item.topic.slug}
            name={item.topic.name}
            chosen={item === current}
            width={phone ? '50%' : `${100 / filled.length}%`}
            phone={phone}
            onPress={() => setChosen(item.topic.slug)}
          />
        ))}
      </View>
      <View aria-live="polite" style={styles.result}>
        <View style={styles.intro}>
          {topic.intro ? <AppText style={styles.introText}>{topic.intro}</AppText> : null}
          <LinkButton
            href={{ pathname: '/topic/[slug]', params: { slug: topic.slug } }}
            label={`More on ${topic.name}`}
            variant="secondary"
            compact
          />
        </View>
        <View style={[styles.parts, !phone && styles.partsWide]}>
          {parts.map((part) => (
            <View key={part.key} style={!phone && [styles.part, parts.length === 1 && styles.partAlone]}>
              <PartTitle icon={part.icon}>{part.name}</PartTitle>
              <StoryCard key={part.story.id} story={part.story} text={breakpoint !== 'tablet'} />
            </View>
          ))}
        </View>
      </View>
    </Band>
  );
}

function Stop({
  name,
  chosen,
  width,
  phone,
  onPress,
}: {
  name: string;
  chosen: boolean;
  width: `${number}%`;
  phone: boolean;
  onPress: () => void;
}) {
  // aria-pressed is web only and missing from React Native's types.
  const toggle = { 'aria-pressed': chosen };
  return (
    <Pressable
      role="button"
      {...toggle}
      onPress={onPress}
      style={(state) => [
        styles.stop,
        phone && styles.stopPhone,
        phone && chosen && styles.stopPhoneChosen,
        (state as { hovered?: boolean }).hovered && !chosen && styles.stopHovered,
        { width },
      ]}>
      <View style={[styles.node, chosen && styles.nodeChosen]} />
      <AppText
        variant="label"
        color={chosen ? Colors.primary : Colors.muted}
        style={[phone ? styles.shrink : styles.stopName, chosen && styles.stopNameChosen]}>
        {name}
      </AppText>
    </Pressable>
  );
}

function PartTitle({ icon, children }: { icon: IconProps['name']; children: ReactNode }) {
  return (
    <View style={styles.partTitle}>
      <Icon name={icon} size={18} color={Colors.primary} />
      <AppText variant="headline" color={Colors.primary}>
        {children}
      </AppText>
    </View>
  );
}

const NODE = 18;
const styles = StyleSheet.create({
  stops: { flexDirection: 'row', flexWrap: 'wrap' },
  track: { position: 'absolute', top: 12 + NODE / 2 - 1, height: 2, backgroundColor: Colors.border },
  stop: { minHeight: 44, alignItems: 'center', gap: Spacing.sm, paddingVertical: 12, paddingHorizontal: Spacing.xs },
  stopPhone: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  stopPhoneChosen: { backgroundColor: Colors.surface },
  stopHovered: { opacity: 0.75 },
  node: {
    width: NODE,
    height: NODE,
    borderRadius: NODE / 2,
    borderWidth: 2,
    borderColor: Colors.inputBorder,
    backgroundColor: Colors.background,
  },
  nodeChosen: { borderWidth: 5, borderColor: Colors.primary, backgroundColor: Colors.accent },
  stopName: { textAlign: 'center' },
  stopNameChosen: { fontFamily: Fonts.bold },
  shrink: { flexShrink: 1 },
  result: { gap: Spacing.lg },
  intro: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  introText: { flexShrink: 1, maxWidth: 720 },
  parts: { gap: Spacing.xl },
  partsWide: { flexDirection: 'row', gap: Spacing.lg },
  part: { flex: 1 },
  partAlone: { maxWidth: 480 },
  partTitle: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, paddingBottom: 12 },
});
