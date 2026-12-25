import type { Metadata } from 'expo-router/server';
import { Link } from 'expo-router';
import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Tag } from '@/components/cms/bits';
import { CmsPage } from '@/components/cms/page';
import { useReloadOnFocus } from '@/components/cms/use-admin-data';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { APP_NAME, Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate, plural } from '@/hooks/format';
import { articlePath, watchPath } from '@/hooks/paths';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { ReportedComment } from '@/lib/types';

export function generateMetadata(): Metadata {
  return { title: `Reported comments | ${APP_NAME}`, robots: { index: false } };
}

export default function ModerationScreen() {
  const fetchPage = useCallback((cursor?: string) => api.adminListReported(cursor), []);
  const { items, status, error, hasMore, loadingMore, loadMore, reload, setItems } = usePaged(fetchPage);
  useReloadOnFocus(reload);

  return (
    <CmsPage title="Reported comments" intro="Comments that readers reported, on videos and articles.">
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="Reports could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && items.length === 0 && <StateBlock title="No reported comments" />}
      {status === 'ready' &&
        items.map((comment) => (
          <ReportCard
            key={comment.id}
            comment={comment}
            onHidden={(hidden) => setItems((list) => list.map((c) => (c.id === comment.id ? { ...c, hidden } : c)))}
            onDismissed={() => setItems((list) => list.filter((c) => c.id !== comment.id))}
            onBanned={() => void reload(true)}
          />
        ))}
      {status === 'ready' && error && <Notice tone="error">{error}</Notice>}
      {status === 'ready' && hasMore && (
        <Button label="Load more" variant="secondary" loading={loadingMore} onPress={() => void loadMore()} />
      )}
    </CmsPage>
  );
}

type Working = 'hide' | 'dismiss' | 'ban' | null;

function ReportCard({
  comment,
  onHidden,
  onDismissed,
  onBanned,
}: {
  comment: ReportedComment;
  onHidden: (hidden: boolean) => void;
  onDismissed: () => void;
  onBanned: () => void;
}) {
  const article = comment.contentType === 'article';
  const [working, setWorking] = useState<Working>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);

  async function run(kind: Exclude<Working, null>, action: () => Promise<void>, done: () => void) {
    setWorking(kind);
    setMessage(null);
    try {
      await action();
      done();
    } catch (e) {
      setMessage({ tone: 'error', text: errorMessage(e) });
    } finally {
      setWorking(null);
      setConfirming(false);
    }
  }

  return (
    <View style={styles.card}>
      <View style={styles.actions}>
        <Tag tone="warning">{plural(comment.reportCount, 'report')}</Tag>
        {comment.hidden && <Tag>Hidden from readers</Tag>}
      </View>
      <AppText>{comment.body}</AppText>
      <AppText variant="small">
        {comment.authorName} · {formatDate(comment.createdAt)} · on the {comment.contentType}{' '}
        <Link href={(article ? articlePath : watchPath)({ id: comment.contentId, title: comment.contentTitle })} style={styles.link}>
          {comment.contentTitle}
        </Link>
      </AppText>
      {comment.reasons.length > 0 && <AppText variant="small">Reasons: {comment.reasons.join('; ')}</AppText>}
      {message && <Notice tone={message.tone}>{message.text}</Notice>}
      <View style={styles.actions}>
        <Button
          label={comment.hidden ? 'Unhide' : 'Hide'}
          variant="secondary"
          compact
          loading={working === 'hide'}
          disabled={working !== null}
          onPress={() =>
            void run(
              'hide',
              () => api.adminSetCommentHidden(comment.id, !comment.hidden),
              () => onHidden(!comment.hidden),
            )
          }
        />
        <Button
          label="Dismiss reports"
          variant="secondary"
          compact
          loading={working === 'dismiss'}
          disabled={working !== null}
          onPress={() => void run('dismiss', () => api.adminDismissReports(comment.id), onDismissed)}
        />
        <Button
          label="Ban author"
          variant="ghost"
          compact
          disabled={working !== null}
          onPress={() => setConfirming(true)}
        />
      </View>
      <Dialog
        open={confirming}
        title={`Ban ${comment.authorName}?`}
        message="They will not be able to comment on any video or article. A superadmin can undo this under Users."
        confirmLabel="Ban author"
        danger
        busy={working === 'ban'}
        onConfirm={() =>
          void run(
            'ban',
            () => api.adminBanCommentAuthor(comment.id),
            () => {
              setMessage({ tone: 'info', text: 'The author can no longer comment.' });
              onBanned();
            },
          )
        }
        onClose={() => setConfirming(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  link: { color: Colors.link, textDecorationLine: 'underline' },
  card: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingBottom: Spacing.md, gap: Spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
});
