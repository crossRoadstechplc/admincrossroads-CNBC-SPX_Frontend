import { StyleSheet, View } from 'react-native';

import { ArticleView } from '@/components/article-view';
import { StageStill } from '@/components/stage-still';
import { Colors, Layout, Spacing } from '@/constants/theme';
import type { Article } from '@/lib/types';

import { toInput } from './article-rules';
import { PreviewFrame } from './preview-frame';
import type { ArticleControl } from './use-article-form';

/** What is in the form now, drawn by the same code as the real page. Hidden videos and figures are left out, as on the site. */
function toArticle(article: Article, { form, video, figures, terms, writer }: ArticleControl): Article {
  const input = toInput(form, 'private');
  return {
    ...article,
    ...input,
    video: video?.visibility === 'public' ? video : null,
    youtubeId: video?.visibility === 'public' ? video.youtubeId : null,
    figures: figures.filter((figure) => figure.visible),
    terms,
    writer: writer?.id === form.writerId ? writer : null,
    readingMinutes: Math.max(1, Math.round(input.body.split(/\s+/).length / 200)),
  };
}

export function ArticlePreview({
  article,
  control,
  onPublish,
  onClose,
}: {
  article: Article;
  control: ArticleControl;
  onPublish: () => void;
  onClose: () => void;
}) {
  const shown = toArticle(article, control);
  return (
    <PreviewFrame label="Preview of the article" title="Preview of the article" canPublish onPublish={onPublish} onClose={onClose}>
      {shown.video && (
        <View style={styles.band}>
          <View style={styles.player}>
            <StageStill video={shown.video} />
          </View>
        </View>
      )}
      <View style={styles.body}>
        <ArticleView article={shown} />
      </View>
    </PreviewFrame>
  );
}

const styles = StyleSheet.create({
  band: { backgroundColor: Colors.primary },
  player: { width: '100%', maxWidth: Layout.player, alignSelf: 'center' },
  body: {
    width: '100%',
    maxWidth: Layout.wide,
    alignSelf: 'center',
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.xxl,
  },
});
