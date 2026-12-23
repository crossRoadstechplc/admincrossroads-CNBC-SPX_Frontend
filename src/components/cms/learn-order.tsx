import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { LinkButton } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Spacing } from '@/constants/theme';
import { LEVELS as LEARN } from '@/hooks/learn-levels';
import { api } from '@/lib/api';
import type { ArticleSummary, LearnLevel, TopicSlug } from '@/lib/types';

import { ItemTags, MoveButtons, Saved } from './bits';
import { moved } from './formats';
import { levelName } from './labels';
import { Section } from './page';
import { useSaveLatest } from './use-save-latest';

/** The explainers of one level, in the order people read them. Each move is saved at once. */
export function LearnOrder({
  level,
  articles,
  hidden,
  topicName,
  onReload,
}: {
  level: LearnLevel;
  /** Public ones, in order. */
  articles: ArticleSummary[];
  /** Private ones of this level. */
  hidden: ArticleSummary[];
  topicName: (slug: TopicSlug) => string;
  onReload: () => void;
}) {
  const [list, setList] = useState(articles);
  const order = useSaveLatest<ArticleSummary[]>(
    (next) =>
      api.adminOrderExplainers(
        level,
        next.map((a) => a.id),
      ),
    onReload,
  );

  function move(from: number, to: number) {
    const next = moved(list, from, to);
    setList(next);
    void order.push(next);
  }

  const edit = (article: ArticleSummary) => (
    <LinkButton
      href={{ pathname: '/admin/articles/[id]', params: { id: article.id } }}
      label="Edit"
      variant="secondary"
      compact
      aria-label={`Edit ${article.title}`}
    />
  );
  return (
    <Section title={levelName(level)} intro={LEARN[level].text}>
      {order.error && <Notice tone="error">The order was not saved. {order.error}</Notice>}
      <Saved>{order.saving ? 'Saving the order.' : order.saved ? 'Order saved. Visitors see it now.' : null}</Saved>
      {list.length === 0 && <AppText variant="small">No public explainers at this level yet.</AppText>}
      {list.length > 0 && (
        <View role="list">
          {list.map((article, i) => (
            <View key={article.id} role="listitem" style={styles.row}>
              <AppText variant="heading" style={styles.place}>
                {i + 1}
              </AppText>
              <View style={styles.text}>
                <AppText variant="headlineSmall">{article.title}</AppText>
                <View style={styles.note}>
                  {article.topic && <AppText variant="meta">{topicName(article.topic)}</AppText>}
                  <ItemTags isSample={article.isSample} />
                </View>
              </View>
              <View style={styles.actions}>
                <MoveButtons name={article.title} index={i} count={list.length} onMove={move} />
                {edit(article)}
              </View>
            </View>
          ))}
        </View>
      )}
      {hidden.length > 0 && (
        <View>
          <AppText variant="label">Private, not shown to visitors yet</AppText>
          {hidden.map((article) => (
            <View key={article.id} style={styles.row}>
              <View style={styles.text}>
                <AppText variant="small" color={Colors.text}>
                  {article.title}
                </AppText>
              </View>
              {edit(article)}
            </View>
          ))}
        </View>
      )}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 10,
  },
  place: { width: 28, fontFamily: Fonts.bold },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minWidth: 0, gap: 3 },
  note: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
});
