import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { listText } from '@/components/publishing';
import { Button, LinkButton } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate } from '@/hooks/format';
import { articlePath } from '@/hooks/paths';
import { api } from '@/lib/api';
import type { Article, ArticleKind, Visibility } from '@/lib/types';

import { ArticleFields } from './article-fields';
import { missingNames, problems, toInput } from './article-rules';
import { Saved } from './bits';
import { DeleteDialog } from './delete-dialog';
import { CmsPage } from './page';
import { useArticleForm } from './use-article-form';
import { useUnsavedGuard } from './use-unsaved-guard';

/** Writes a new article, or edits `article`. `justSaved` is true right after a new one got its own address. */
export function ArticleEditor({ article, kind, justSaved }: { article?: Article; kind?: ArticleKind; justSaved?: boolean }) {
  const router = useRouter();
  const [current, setCurrent] = useState<Article | null>(article ?? null);
  const [tried, setTried] = useState<Visibility | null>(null);
  const [saving, setSaving] = useState<Visibility | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(justSaved ? 'Saved.' : null);
  const [deleting, setDeleting] = useState<Article | null>(null);
  const busy = useRef(false);

  const control = useArticleForm(article ?? null, kind, () => {
    setSaved(null);
    setError(null);
  });
  const { form, dirty } = control;
  const guard = useUnsavedGuard(dirty && saving === null);

  const isPublic = current?.visibility === 'public';
  const errors = tried ? problems(form, tried) : {};
  const missing = missingNames(problems(form, 'public'));
  const off = saving !== null;

  async function save(visibility: Visibility) {
    if (busy.current) return;
    setTried(visibility);
    setError(null);
    setSaved(null);
    const found = missingNames(problems(form, visibility));
    if (found.length) {
      const action = visibility === 'private' ? 'save' : isPublic ? 'save a public article' : 'publish';
      return setError(`Before you can ${action}, check or add ${listText(found)}. Each one is marked in red above.`);
    }
    busy.current = true;
    setSaving(visibility);
    try {
      const input = toInput(form, visibility);
      if (!current) {
        const created = await api.adminCreateArticle(input);
        guard.release();
        router.replace({ pathname: '/admin/articles/[id]', params: { id: created.id, saved: '1' } });
        return;
      }
      const wasPublic = isPublic;
      const updated = await api.adminUpdateArticle(current.id, input);
      setCurrent(updated);
      control.reset(updated);
      setTried(null);
      setSaved(
        visibility === 'public'
          ? wasPublic
            ? 'Saved. Visitors see the changes now.'
            : 'Published. Everyone can read it now.'
          : wasPublic
            ? 'Saved and private. Visitors can no longer see it.'
            : 'Saved. Only admins can see it.',
      );
    } catch (e) {
      setError(errorMessage(e));
    }
    busy.current = false;
    setSaving(null);
  }

  const status = current
    ? isPublic
      ? `Public since ${formatDate(current.publishedAt ?? current.createdAt)}`
      : 'Private: only admins can see it'
    : 'New: not saved yet';

  return (
    <CmsPage
      title={current ? 'Edit article' : 'Write an article'}
      action={
        current && (
          <View style={styles.buttons}>
            {isPublic && (
              <LinkButton href={articlePath(current)} label="See it on the site" variant="secondary" compact />
            )}
            <Button label="Delete" variant="ghost" compact disabled={off} onPress={() => setDeleting(current)} />
          </View>
        )
      }
      footer={
        <>
          {error && <Notice tone="error">{error}</Notice>}
          <Saved>{saved}</Saved>
          <View style={styles.footer}>
            <View style={styles.status}>
              <AppText variant="label">{status}</AppText>
              <AppText variant="small">
                {dirty
                  ? 'You have changes that are not saved.'
                  : !isPublic && missing.length > 0
                    ? `To publish, add ${listText(missing)}.`
                    : current
                      ? 'All changes are saved.'
                      : ''}
              </AppText>
            </View>
            <View style={styles.buttons}>
              <Button
                label={isPublic ? 'Make private' : 'Save as private'}
                variant="secondary"
                loading={saving === 'private'}
                disabled={off || (current !== null && !isPublic && !dirty)}
                onPress={() => void save('private')}
              />
              <Button
                label={isPublic ? 'Save changes' : 'Publish'}
                loading={saving === 'public'}
                disabled={off || (isPublic && !dirty)}
                onPress={() => void save('public')}
              />
            </View>
          </View>
        </>
      }>
      <ArticleFields control={control} errors={errors} disabled={off} />

      <DeleteDialog
        item={deleting}
        title="Delete this article?"
        message={(item) => `"${item.title}" will be removed with its comments and likes. This cannot be undone.`}
        onDelete={async (item) => {
          await api.adminDeleteArticle(item.id);
          guard.release();
          router.dismissTo('/admin/articles');
        }}
        onClose={() => setDeleting(null)}
      />
      {guard.dialog}
    </CmsPage>
  );
}

const styles = StyleSheet.create({
  buttons: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, gap: Spacing.sm },
  footer: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  status: { flexShrink: 1, borderLeftWidth: 4, borderLeftColor: Colors.accent, paddingLeft: 12 },
});
