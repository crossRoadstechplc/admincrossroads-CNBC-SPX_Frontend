import { useCallback, useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { readDraft, saveDraft } from '@/hooks/drafts';
import { errorMessage } from '@/hooks/errors';
import { formatDate, plural } from '@/hooks/format';
import { loginHref } from '@/hooks/safe-next';
import { useLoginGate } from '@/hooks/use-login-gate';
import { usePaged } from '@/hooks/use-paged';
import { api } from '@/lib/api';
import type { Comment } from '@/lib/types';

import { Button, LinkButton } from './ui/button';
import { Choice } from './ui/choice';
import { Dialog } from './ui/dialog';
import { Field } from './ui/field';
import { Notice, StateBlock } from './ui/notice';
import { SectionTitle } from './ui/section-title';
import { AppText } from './ui/text';

const MAX = 2000;
const REASONS = [
  { value: 'Spam', label: 'Spam' },
  { value: 'Abuse or hate', label: 'Abuse or hate' },
  { value: 'Personal information', label: 'Personal information' },
  { value: 'Other', label: 'Other' },
] as const;
type Reason = (typeof REASONS)[number]['value'];

type Action = { kind: 'delete' | 'report' | 'block'; comment: Comment };

/** `path` is the address of the page the comments are on. */
export function Comments({ contentId, path, initialCount }: { contentId: string; path: string; initialCount: number }) {
  const { ready, account, allow, loggedOut } = useLoginGate(path);
  const [count, setCount] = useState(initialCount);
  const [action, setAction] = useState<Action | null>(null);
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const setDone = (text: string) => setNotice({ tone: 'info', text });
  const fetchPage = useCallback((cursor?: string) => api.listComments(contentId, cursor), [contentId]);
  const { items, status, error, hasMore, loadingMore, loadMore, reload, setItems } = usePaged(fetchPage);

  // Whose comments are "mine" changes on login and logout.
  const accountId = account?.id;
  const loadedFor = useRef(accountId);
  useEffect(() => {
    if (loadedFor.current === accountId) return;
    loadedFor.current = accountId;
    void reload(true);
  }, [accountId, reload]);

  function start(next: Action) {
    if (allow('moderate', (text) => setNotice({ tone: 'error', text }))) setAction(next);
  }

  function finished(finishedAction: Action) {
    const { kind, comment } = finishedAction;
    setAction(null);
    if (kind === 'delete') {
      setItems((list) => list.filter((c) => c.id !== comment.id));
      setCount((n) => Math.max(0, n - 1));
      setDone('Comment deleted.');
    } else if (kind === 'report') {
      setDone('Thank you. The comment has been reported.');
    } else {
      setItems((list) => list.filter((c) => c.id !== comment.id));
      setDone('You will no longer see comments from this person.');
      void reload(true);
    }
  }

  return (
    <View style={styles.section}>
      <SectionTitle>{plural(count, 'comment')}</SectionTitle>
      <CommentForm
        contentId={contentId}
        path={path}
        onPosted={(comment) => {
          setItems((list) => [comment, ...list.filter((c) => c.id !== comment.id)]);
          setCount((n) => n + 1);
          setNotice(null);
        }}
      />
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      {status === 'loading' && <StateBlock loading />}
      {status === 'error' && (
        <StateBlock title="Comments could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
      )}
      {status === 'ready' && items.length === 0 && <AppText variant="small">No comments yet.</AppText>}
      {status === 'ready' &&
        items.map((comment) => (
          <View key={comment.id} style={styles.comment}>
            <View style={styles.meta}>
              <AppText variant="label" style={styles.author}>
                {comment.authorName}
              </AppText>
              <AppText variant="small">{formatDate(comment.createdAt)}</AppText>
            </View>
            {comment.hidden && <AppText variant="small">Hidden by a moderator</AppText>}
            <AppText>{comment.body}</AppText>
            <View style={styles.actions}>
              {comment.isMine && (account || !ready) ? (
                <Button
                  label="Delete"
                  variant="ghost"
                  compact
                  aria-label="Delete your comment"
                  onPress={() => start({ kind: 'delete', comment })}
                />
              ) : (
                <>
                  <Button
                    label="Report"
                    variant="ghost"
                    compact
                    aria-label={`Report comment by ${comment.authorName}`}
                    onPress={() => start({ kind: 'report', comment })}
                  />
                  <Button
                    label="Block"
                    variant="ghost"
                    compact
                    aria-label={`Block ${comment.authorName}`}
                    onPress={() => start({ kind: 'block', comment })}
                  />
                </>
              )}
            </View>
          </View>
        ))}
      {status === 'ready' && error && <Notice tone="error">{error}</Notice>}
      {status === 'ready' && hasMore && (
        <Button label="Load more comments" variant="secondary" loading={loadingMore} onPress={() => void loadMore()} />
      )}
      {action && (
        <ActionDialog action={action} loggedOut={loggedOut} onDone={finished} onClose={() => setAction(null)} />
      )}
    </View>
  );
}

function CommentForm({
  contentId,
  path,
  onPosted,
}: {
  contentId: string;
  path: string;
  onPosted: (comment: Comment) => void;
}) {
  const { ready, account, error: sessionError, refresh, loggedOut } = useLoginGate(path);
  const [body, setBody] = useState(() => readDraft(contentId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function change(text: string) {
    setBody(text);
    saveDraft(contentId, text);
  }

  async function post() {
    const text = body.trim();
    if (!text) return setError('Write a comment first.');
    setBusy(true);
    setError(null);
    try {
      const comment = await api.addComment(contentId, text);
      change('');
      onPosted(comment);
    } catch (e) {
      if (!(await loggedOut(e))) setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  if (!ready) return <View style={styles.formSpace} />;
  if (!account) {
    if (sessionError) {
      return (
        <View style={styles.prompt}>
          <Notice tone="error">{sessionError}</Notice>
          <View style={styles.promptActions}>
            <Button label="Try again" variant="secondary" onPress={() => void refresh()} />
          </View>
        </View>
      );
    }
    return (
      <View style={styles.prompt}>
        <AppText>
          {body.trim()
            ? 'Your comment has been kept. Log in to post it.'
            : 'You need an account to comment. Your display name is shown with each comment.'}
        </AppText>
        <View style={styles.promptActions}>
          <LinkButton href={loginHref(path, { reason: 'engage' })} label="Log in to comment" />
          <LinkButton
            href={loginHref(path, { reason: 'engage', mode: 'create' })}
            label="Create account"
            variant="secondary"
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.form}>
      <Field
        label="Add a comment"
        value={body}
        onChangeText={change}
        lines={3}
        maxLength={MAX}
        editable={!busy}
        error={error}
        hint={body.length > MAX - 200 ? `${MAX - body.length} characters left` : undefined}
      />
      <View style={styles.formFooter}>
        <AppText variant="small" style={styles.postingAs}>
          Posting as <AppText variant="label">{account.displayName || 'your account name'}</AppText>
        </AppText>
        <Button label="Post comment" loading={busy} onPress={() => void post()} />
      </View>
    </View>
  );
}

function ActionDialog({
  action,
  loggedOut,
  onDone,
  onClose,
}: {
  action: Action;
  loggedOut: (error: unknown) => Promise<boolean>;
  onDone: (action: Action) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState<Reason | null>(null);
  const [details, setDetails] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { kind, comment } = action;

  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      if (kind === 'delete') await api.deleteOwnComment(comment.id);
      else if (kind === 'block') await api.blockCommentAuthor(comment.id);
      else await api.reportComment(comment.id, details.trim() ? `${reason}: ${details.trim()}` : reason!);
      onDone(action);
    } catch (e) {
      if (await loggedOut(e)) return onClose();
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  const text = {
    delete: { title: 'Delete your comment?', message: 'This cannot be undone.', confirm: 'Delete' },
    block: {
      title: `Block ${comment.authorName}?`,
      message: 'You will no longer see any comments from this person.',
      confirm: 'Block',
    },
    report: { title: 'Report this comment', message: 'What is wrong with it?', confirm: 'Send report' },
  }[kind];

  return (
    <Dialog
      open
      title={text.title}
      message={text.message}
      confirmLabel={text.confirm}
      danger={kind !== 'report'}
      busy={busy}
      error={error}
      confirmDisabled={kind === 'report' && !reason}
      onConfirm={() => void confirm()}
      onClose={onClose}>
      {kind === 'report' && (
        <>
          <Choice label="Reason" options={REASONS} value={reason} onChange={setReason} disabled={busy} />
          <Field label="Details (optional)" value={details} onChangeText={setDetails} lines={2} maxLength={300} />
        </>
      )}
    </Dialog>
  );
}

const styles = StyleSheet.create({
  section: { gap: Spacing.md },
  form: { gap: 12, backgroundColor: Colors.background },
  formFooter: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  postingAs: { flexShrink: 1 },
  /** Holds the height of the prompt until the session is known. */
  formSpace: { minHeight: 132 },
  prompt: { gap: 12, padding: Spacing.md, backgroundColor: Colors.surface },
  promptActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  comment: { borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: Spacing.md, gap: Spacing.xs },
  meta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  author: { flexShrink: 1 },
  actions: { flexDirection: 'row', gap: Spacing.xs, marginLeft: -12 },
});
