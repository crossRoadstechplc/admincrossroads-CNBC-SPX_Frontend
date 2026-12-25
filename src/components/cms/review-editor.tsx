import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { listText } from '@/components/publishing';
import { Button, LinkButton } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { api } from '@/lib/api';
import { ApiError, type ReviewItem } from '@/lib/types';

import { ArticleFields } from './article-fields';
import { ArticlePreview } from './article-preview';
import { missingNames, problems, toInput, toSources } from './article-rules';
import { Saved } from './bits';
import { FactCheck } from './fact-check';
import { formatDateTime } from './formats';
import { CmsPage } from './page';
import { pageNames, PlaceFields, type Place } from './place-fields';
import { refreshReviewCounts } from './review-counts';
import { clearNote, leaveNote, nextReview, readNote } from './review-next';
import { useArticleForm } from './use-article-form';
import { useTopicChoices } from './use-topic-choices';
import { useUnsavedGuard } from './use-unsaved-guard';

type DraftItem = Extract<ReviewItem, { type: 'article' }>;

/** One draft that waits: its text to correct, what it is based on, where it will appear, and the decision. */
export function ReviewEditor({ item }: { item: DraftItem }) {
  const router = useRouter();
  const desktop = useBreakpoint() === 'desktop';
  const topics = useTopicChoices();
  const { notes } = item;
  const [article, setArticle] = useState(item.article);
  const [place, setPlace] = useState<Place>({ homePlace: notes.homePlace, fiveLine: notes.fiveLine });
  const [tried, setTried] = useState<'private' | 'public' | null>(null);
  const [working, setWorking] = useState<'save' | 'publish' | 'reject' | null>(null);
  const [asking, setAsking] = useState<'publish' | 'reject' | null>(null);
  const [preview, setPreview] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** At first: what happened to the draft before this one. */
  const [saved, setSaved] = useState(readNote);
  const [gone, setGone] = useState(false);
  const busy = useRef(false);

  useEffect(clearNote, []);

  const control = useArticleForm(item.article, undefined, () => {
    setSaved(null);
    setError(null);
  });
  const { form, dirty } = control;
  const guard = useUnsavedGuard(dirty && !gone && working === null);
  const errors = tried ? problems(form, tried) : {};
  const missing = missingNames(problems(form, 'public'));
  const off = working !== null;
  const pages = pageNames(form, place, form.topic && topics.name(form.topic));

  /** True when the form may be sent. Otherwise says what is missing. */
  function check(kind: 'private' | 'public'): boolean {
    setTried(kind);
    setError(null);
    setSaved(null);
    const found = missingNames(problems(form, kind));
    if (!found.length) return true;
    setError(`Before you can ${kind === 'public' ? 'publish' : 'save'}, check or add ${listText(found)}. Each one is marked in red above.`);
    return false;
  }

  async function run(kind: 'save' | 'publish' | 'reject', action: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setWorking(kind);
    setError(null);
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
      // Another admin may have been faster. Their decision stands.
      if (e instanceof ApiError && ['not_found', 'invalid'].includes(e.code)) {
        const still = await api.adminGetReviewItem(item.id).catch(() => item);
        if (!still) setGone(true);
      }
    }
    busy.current = false;
    setWorking(null);
    setAsking(null);
  }

  const send = async () => {
    const updated = await api.adminUpdateArticle(item.id, toInput(form, 'private'));
    setArticle(updated);
    control.reset(updated);
  };

  async function goOn(note: string) {
    guard.release();
    leaveNote(note);
    void refreshReviewCounts();
    router.replace(await nextReview(item));
  }

  const save = () => {
    if (!check('private')) return;
    void run('save', async () => {
      await send();
      setTried(null);
      setSaved('Saved. It still waits for review.');
    });
  };
  const askPublish = () => {
    setPreview(false);
    if (check('public')) setAsking('publish');
  };
  const publish = () =>
    run('publish', async () => {
      if (dirty) await send();
      await api.adminPublishReviewed(item.id, { homePlace: place.homePlace, fiveLine: place.fiveLine.trim() });
      await goOn(`Published: ${form.title.trim()}`);
    });
  const reject = () =>
    run('reject', async () => {
      await api.adminRejectReviewed(item.id);
      await goOn(`Rejected and deleted: ${article.title}`);
    });

  if (gone) return <Handled />;


  return (
    <CmsPage
      title="Review a draft"
      intro={`Written automatically from other outlets’ stories. Waiting since ${formatDateTime(item.waitingSince)}. Read it, compare it with the original stories, and correct what is needed.`}
      action={<LinkButton href="/admin/review" dismissTo label="All waiting items" variant="secondary" compact />}
      footer={
        <>
          {error && <Notice tone="error">{error}</Notice>}
          <Saved>{saved}</Saved>
          <View style={styles.footer}>
            <View style={styles.status}>
              <AppText variant="label">Draft: only admins can see it</AppText>
              <AppText variant="small">
                {dirty
                  ? 'You have changes that are not saved. Publish saves them too.'
                  : missing.length > 0
                    ? `To publish, add ${listText(missing)}.`
                    : 'All changes are saved.'}
              </AppText>
            </View>
            <View style={styles.buttons}>
              <Button label="Reject" variant="ghost" disabled={off} onPress={() => setAsking('reject')} />
              <Button label="Preview" variant="secondary" disabled={off} onPress={() => setPreview(true)} />
              <Button label="Save" variant="secondary" loading={working === 'save'} disabled={off || !dirty} onPress={save} />
              <Button label="Publish" disabled={off} onPress={askPublish} />
            </View>
          </View>
        </>
      }>
      {notes.warnings.length > 0 && (
        <View role="region" aria-label="Warnings" style={styles.warnings}>
          <AppText variant="headlineSmall" level={2} color={Colors.destructiveStrong}>
            Look at this first
          </AppText>
          <View role="list" style={styles.warningList}>
            {notes.warnings.map((warning, index) => (
              <View key={index} role="listitem" style={styles.warning}>
                <View style={styles.bullet} />
                <AppText variant="small" color={Colors.text} style={styles.warningText}>
                  {warning}
                </AppText>
              </View>
            ))}
          </View>
        </View>
      )}
      <View style={desktop && styles.sides}>
        <View style={[styles.main, desktop && styles.mainWide]}>
          <PlaceFields
            form={form}
            errors={errors}
            place={place}
            reason={notes.placeReason}
            disabled={off}
            onForm={control.set}
            onPlace={(next) => {
              setPlace(next);
              setSaved(null);
            }}
          />
          <ArticleFields control={control} errors={errors} disabled={off} placed />
        </View>
        <View role="complementary" aria-label="Original stories and facts" style={desktop ? styles.aside : styles.below}>
          <FactCheck sources={toSources(form)} facts={notes.facts} />
        </View>
      </View>

      {preview && (
        <ArticlePreview article={article} control={control} onPublish={askPublish} onClose={() => setPreview(false)} />
      )}
      <Dialog
        open={asking === 'publish'}
        title="Publish this article?"
        message={`Everyone can read it straight away. It will appear on: ${listText(pages)}.${dirty ? ' Your changes are saved first.' : ''}`}
        confirmLabel="Publish"
        busy={working === 'publish'}
        onConfirm={() => void publish()}
        onClose={() => setAsking(null)}
      />
      <Dialog
        open={asking === 'reject'}
        title="Reject this draft?"
        message="The draft is deleted, and this story is not drafted again. This cannot be undone."
        confirmLabel="Reject"
        danger
        busy={working === 'reject'}
        onConfirm={() => void reject()}
        onClose={() => setAsking(null)}
      />
      {guard.dialog}
    </CmsPage>
  );
}

/** Somebody else published or rejected it. */
export function Handled() {
  return (
    <CmsPage title="Review a draft">
      <StateBlock title="This item no longer waits" message="Another admin may have published or rejected it already.">
        <LinkButton href="/admin/review" dismissTo label="See what still waits" variant="secondary" />
      </StateBlock>
    </CmsPage>
  );
}

const styles = StyleSheet.create({
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  status: { flexShrink: 1, borderLeftWidth: 4, borderLeftColor: Colors.accent, paddingLeft: 12 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: Spacing.sm },
  sides: { flexDirection: 'row', gap: Spacing.xl },
  main: { gap: Spacing.lg },
  mainWide: { flex: 1, minWidth: 0 },
  aside: { width: 320, gap: Spacing.lg },
  below: { gap: Spacing.lg, paddingTop: Spacing.lg },
  warnings: { gap: Spacing.sm, padding: Spacing.md, backgroundColor: Colors.destructiveSurface, borderLeftWidth: 4, borderLeftColor: Colors.destructiveStrong },
  warningList: { gap: Spacing.xs },
  warning: { flexDirection: 'row', gap: 10 },
  bullet: { width: 6, height: 6, marginTop: 7, backgroundColor: Colors.destructiveStrong },
  warningText: { flex: 1 },
});
