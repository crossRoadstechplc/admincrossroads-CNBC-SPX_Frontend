import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Layout, Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import { LEVELS } from '@/hooks/learn-levels';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Article } from '@/lib/types';

import { ArticleBody } from './article-body';
import { FigureRow } from './figures';
import { Sources, sourceNames } from './sources';
import { StoryList } from './stories';
import { Picture } from './thumbnail';
import { TopicLink } from './topic-link';
import { LinkButton } from './ui/button';
import { Notice } from './ui/notice';
import { SectionTitle } from './ui/section-title';
import { AppText } from './ui/text';
import { Portrait } from './voice-card';
import { TermItem } from './word-list';

/** An article as visitors read it, without the player, which goes above it. The children follow under the text. */
export function ArticleView({ article, children }: { article: Article; children?: ReactNode }) {
  const breakpoint = useBreakpoint();
  const phone = breakpoint === 'phone';
  const desktop = breakpoint === 'desktop';
  const { video, writer, terms, figures } = article;
  const hasRail = terms.length > 0 || figures.length > 0;
  const from = sourceNames(article.sources);

  return (
    <View style={[styles.page, desktop && styles.pageDesktop]}>
      <View style={[styles.main, desktop && styles.mainDesktop]}>
        <View style={styles.intro}>
          {article.kind === 'opinion' ? (
            <TopicLink href="/opinion" label="Opinion" />
          ) : article.kind === 'explainer' ? (
            <TopicLink href="/learn" label={article.level ? `Learn: ${LEVELS[article.level].name}` : 'Learn'} />
          ) : null}
          {article.kind === 'news' && <TopicLink topic={article.topic} />}
          <AppText variant={phone ? 'titleSmall' : 'title'} level={1}>
            {article.title}
          </AppText>
          <AppText variant="lead">{article.summary}</AppText>
          <View style={styles.byline}>
            {writer && <Portrait writer={writer} size={40} />}
            <View style={styles.shrink}>
              {writer && (
                <AppText variant="label">
                  {writer.name}
                  {writer.role ? <AppText variant="small">{`, ${writer.role}`}</AppText> : null}
                </AppText>
              )}
              <AppText variant="small">
                {formatDate(article.publishedAt ?? article.createdAt)} · {article.readingMinutes} min read
              </AppText>
              {article.kind === 'news' && from ? <AppText variant="small">{from}</AppText> : null}
            </View>
          </View>
          {article.isSample && <Notice announce={false}>Sample content. Not real news.</Notice>}
        </View>
        {!video && (
          <View style={styles.figure}>
            <Picture
              imageUrl={article.imageUrl}
              alt={article.imageAlt}
              youtubeId={article.youtubeId}
              topic={article.topic}
              seed={article.id}
              large
            />
            {article.imageUrl && article.imageCredit ? (
              <AppText variant="meta">Picture: {article.imageCredit}</AppText>
            ) : null}
          </View>
        )}
        {article.keyPoints.length > 0 && (
          <View style={styles.short}>
            <AppText variant="headline" level={2} color={Colors.primary}>
              The short version
            </AppText>
            <View role="list" style={styles.points}>
              {article.keyPoints.map((point, index) => (
                <View key={index} role="listitem" style={styles.point}>
                  <View style={styles.marker} />
                  <AppText style={styles.pointText}>{point}</AppText>
                </View>
              ))}
            </View>
          </View>
        )}
        <ArticleBody body={article.body} />
        <Sources sources={article.sources} />
        {!desktop && hasRail && <Extras article={article} />}
        {children}
      </View>
      {desktop && hasRail && (
        <View role="complementary" aria-label="Words and numbers" style={styles.rail}>
          <Extras article={article} />
        </View>
      )}
    </View>
  );
}

function Extras({ article: { terms, figures } }: { article: Article }) {
  return (
    <View style={styles.extras}>
      {terms.length > 0 && (
        <View style={styles.block}>
          <SectionTitle>Words to know</SectionTitle>
          {terms.map((term) => (
            <TermItem key={term.id} term={term} />
          ))}
          <LinkButton href="/learn" label="All words" variant="secondary" compact />
        </View>
      )}
      {figures.length > 0 && (
        <View>
          <SectionTitle>The numbers</SectionTitle>
          {figures.some((figure) => figure.isSample) && (
            <AppText variant="small" style={styles.sampleLine}>
              {figures.every((figure) => figure.isSample)
                ? 'Sample data. Not real prices.'
                : 'Figures marked Sample are not real prices.'}
            </AppText>
          )}
          <StoryList>
            {figures.map((figure) => (
              <FigureRow key={figure.id} figure={figure} />
            ))}
          </StoryList>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { gap: Spacing.xl },
  pageDesktop: { flexDirection: 'row', justifyContent: 'center', gap: 56 },
  main: { gap: Spacing.xl },
  mainDesktop: { flex: 1, maxWidth: Layout.form + 40 },
  rail: { width: Layout.rail },
  intro: { gap: 14 },
  byline: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  shrink: { flexShrink: 1 },
  figure: { gap: 6 },
  short: { backgroundColor: Colors.surface, borderTopWidth: 4, borderTopColor: Colors.accent, padding: Spacing.lg, gap: 12 },
  points: { gap: 12 },
  point: { flexDirection: 'row', gap: 12 },
  marker: { width: 8, height: 8, marginTop: 9, backgroundColor: Colors.primary },
  pointText: { flex: 1 },
  extras: { gap: Spacing.xl },
  block: { gap: Spacing.md, alignItems: 'stretch' },
  sampleLine: { paddingTop: Spacing.xs },
});
