import type { Metadata } from 'expo-router/server';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { ItemTags, Saved, Tag } from '@/components/cms/bits';
import { formatNotBefore, loadAll } from '@/components/cms/formats';
import { KIND_NAMES } from '@/components/cms/labels';
import { CmsPage, Section } from '@/components/cms/page';
import { SamplePanel } from '@/components/cms/sample-panel';
import { StatTile, TaskRow } from '@/components/cms/stat-tile';
import { useAdminData } from '@/components/cms/use-admin-data';
import { hasTranscript, listText } from '@/components/publishing';
import { LinkButton } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { formatDate, plural } from '@/hooks/format';
import { api } from '@/lib/api';

export function generateMetadata(): Metadata {
  return { title: `Admin | ${APP_NAME}`, robots: { index: false } };
}

const DRAFTS = 6;
const DAY_MS = 86_400_000;

async function load() {
  const [videos, articles, reports, figures, homepage, samples, feed, review, newsroom] = await Promise.all([
    loadAll((cursor) => api.adminListContent(cursor)),
    loadAll((cursor) => api.adminListArticles({}, cursor)),
    loadAll((cursor) => api.adminListReported(cursor)),
    api.adminListFigures(),
    api.adminGetHomepage(),
    api.adminCountSamples(),
    // Only for a line under To do.
    api.adminGetRatesFeed().catch(() => null),
    api.adminCountReview().catch(() => null),
    api.adminGetNewsroom().catch(() => null),
  ]);
  const drafts = [
    ...articles.map((a) => ({ id: a.id, title: a.title, createdAt: a.createdAt, visibility: a.visibility, isSample: a.isSample, what: KIND_NAMES[a.kind], article: true })),
    ...videos.map((v) => ({ id: v.id, title: v.title, createdAt: v.createdAt, visibility: v.visibility, isSample: v.isSample, what: 'Video', article: false })),
  ]
    .filter((item) => item.visibility === 'private')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const shown = figures.filter((f) => f.visible);
  return {
    videos: videos.length,
    publicVideos: videos.filter((v) => v.visibility === 'public').length,
    withoutTopic: videos.filter((v) => !v.topic).length,
    withoutTranscript: videos.filter((v) => !hasTranscript(v.transcript)).length,
    articles: articles.length,
    publicArticles: articles.filter((a) => a.visibility === 'public').length,
    reports: reports.length,
    figures: shown.length,
    oldFigures: shown.filter((f) => !f.automatic && (!f.asOf || Date.now() - Date.parse(f.asOf) > DAY_MS)).length,
    waitingArticles: review?.articles ?? 0,
    waitingVideos: review?.videos ?? 0,
    newsroomProblem: Boolean(
      newsroom?.available &&
        newsroom.enabled &&
        newsroom.problem &&
        // The AI's daily limit is no fault. It ends by itself.
        !(newsroom.problem.includes('429') && formatNotBefore(newsroom.aiReadyAt, Date.now())),
    ),
    ratesProblem: Boolean(feed?.problem),
    // Both come from one database column type, so equal settings are equal text.
    homepageWaiting: JSON.stringify(homepage.draft) !== JSON.stringify(homepage.published),
    drafts,
    samples,
  };
}

export default function OverviewScreen() {
  const { data, error, retry, refresh } = useAdminData(load, { onFocus: true });
  const [message, setMessage] = useState<string | null>(null);
  const nothingToDo =
    data &&
    !data.waitingArticles &&
    !data.waitingVideos &&
    !data.newsroomProblem &&
    !data.withoutTopic && !data.withoutTranscript && !data.oldFigures && !data.ratesProblem && !data.homepageWaiting && !data.reports;

  return (
    <CmsPage title="Overview" intro="What is on the site and what needs attention.">
      <View style={styles.actions}>
        <LinkButton href="/admin/articles/new" label="Write an article" />
        <LinkButton href="/admin/videos/new" label="Add video" variant="secondary" />
        <LinkButton href="/admin/market-data" label="Enter today’s values" variant="secondary" />
        <LinkButton href="/admin/homepage" label="Change the homepage" variant="secondary" />
      </View>
      <Saved>{message}</Saved>
      {error && !data && <StateBlock title="The overview could not be loaded" message={error} onRetry={retry} />}
      {!error && !data && <StateBlock loading />}
      {data && (
        <>
          <View style={styles.tiles}>
            <StatTile href="/admin/articles" label="Articles" value={data.articles} note={`${data.publicArticles} public`} />
            <StatTile href="/admin/videos" label="Videos" value={data.videos} note={`${data.publicVideos} public`} />
            <StatTile href="/admin/market-data" label="Market figures" value={data.figures} note="shown to visitors" />
            <StatTile
              href="/admin/moderation"
              label="Reported comments"
              value={data.reports}
              note={data.reports ? 'to check' : 'nothing to check'}
              urgent={data.reports > 0}
            />
          </View>

          <Section title="To do">
            {nothingToDo && <AppText variant="small">Nothing needs attention right now.</AppText>}
            <View>
              {data.waitingArticles + data.waitingVideos > 0 && (
                <TaskRow
                  text={`${listText([
                    data.waitingArticles ? plural(data.waitingArticles, 'article draft') : '',
                    data.waitingVideos ? plural(data.waitingVideos, 'new video') : '',
                  ].filter(Boolean))} to review`}
                  href="/admin/review"
                  action="Review"
                />
              )}
              {data.newsroomProblem && (
                <TaskRow text="The last round of reading the news outlets did not work" href="/admin/outlets" action="See why" />
              )}
              {data.reports > 0 && (
                <TaskRow text={`${plural(data.reports, 'reported comment')} to check`} href="/admin/moderation" action="Check comments" />
              )}
              {data.homepageWaiting && (
                <TaskRow text="The homepage has a draft that is not published" href="/admin/homepage" action="Open homepage" />
              )}
              {data.ratesProblem && (
                <TaskRow text="The last check for exchange rates did not work" href="/admin/market-data" action="See why" />
              )}
              {data.oldFigures > 0 && (
                <TaskRow
                  text={`${plural(data.oldFigures, 'market figure')} without a value from the last 24 hours`}
                  href="/admin/market-data"
                  action="Enter values"
                />
              )}
              {data.withoutTopic > 0 && (
                <TaskRow text={`${plural(data.withoutTopic, 'video')} without a topic`} href="/admin/videos" action="Choose topics" />
              )}
              {data.withoutTranscript > 0 && (
                <TaskRow text={`${plural(data.withoutTranscript, 'video')} without a transcript`} href="/admin/videos" action="Open videos" />
              )}
            </View>
          </Section>

          <Section title="Drafts" intro="Private articles and videos, newest first.">
            {data.drafts.length === 0 && <AppText variant="small">No drafts.</AppText>}
            <View>
              {data.drafts.slice(0, DRAFTS).map((draft) => (
                <View key={draft.id} style={styles.draft}>
                  <View style={styles.draftText}>
                    <AppText variant="headlineSmall" numberOfLines={2}>
                      {draft.title}
                    </AppText>
                    <View style={styles.draftNote}>
                      <Tag>{draft.what}</Tag>
                      <ItemTags isSample={draft.isSample} />
                      <AppText variant="meta">{formatDate(draft.createdAt)}</AppText>
                    </View>
                  </View>
                  <LinkButton
                    href={
                      draft.article
                        ? { pathname: '/admin/articles/[id]', params: { id: draft.id } }
                        : { pathname: '/admin/videos/[id]', params: { id: draft.id } }
                    }
                    label="Continue"
                    variant="secondary"
                    compact
                    aria-label={`Continue ${draft.title}`}
                  />
                </View>
              ))}
            </View>
            {data.drafts.length > DRAFTS && (
              <AppText variant="small">
                And {data.drafts.length - DRAFTS} more. Choose Private only under Articles or Videos to see all.
              </AppText>
            )}
          </Section>

          <SamplePanel
            count={data.samples}
            onDeleted={(deleted) => {
              setMessage(`${plural(deleted, 'sample')} deleted.`);
              void refresh();
            }}
          />
        </>
      )}
    </CmsPage>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  draft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 10,
  },
  draftText: { flex: 1, minWidth: 0, gap: 4 },
  draftNote: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
});
