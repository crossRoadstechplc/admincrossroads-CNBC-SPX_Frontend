import { StyleSheet, View } from 'react-native';

import { clip } from '@/components/seo/meta';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { siteUrl } from '@/constants/site';
import { APP_NAME, Colors, Fonts, Spacing } from '@/constants/theme';
import { slugOf } from '@/hooks/paths';

import { SEO_DESCRIPTION, SEO_TITLE, type ArticleForm } from './article-rules';
import { Panel, PanelGroup } from './panel';

/** How the article looks in search results. Closed at first, because the title and summary do well by themselves. */
export function SearchEngineFields({
  form,
  disabled,
  onChange,
}: {
  form: ArticleForm;
  disabled: boolean;
  onChange: (change: Partial<ArticleForm>) => void;
}) {
  const own = Boolean(form.seoTitle.trim() || form.seoDescription.trim());
  const title = form.seoTitle.trim() || form.title.trim() || 'Title of the article';
  const text = clip(form.seoDescription || form.summary) || 'The summary of the article.';
  const address = (siteUrl('/article/') ?? '/article/').replace(/^https:\/\//, '');
  return (
    <PanelGroup>
      <Panel name="article-search-engines" title="Search engines" status={own ? 'Own title or description' : 'Uses the title and the summary'}>
        <Field
          label="Search title"
          hint={`Optional. Left empty, the title is used. ${form.seoTitle.length} of ${SEO_TITLE} characters.`}
          value={form.seoTitle}
          maxLength={SEO_TITLE}
          editable={!disabled}
          onChangeText={(seoTitle) => onChange({ seoTitle })}
        />
        <Field
          label="Search description"
          hint={`Optional. Left empty, the summary is used. ${form.seoDescription.length} of ${SEO_DESCRIPTION} characters.`}
          value={form.seoDescription}
          maxLength={SEO_DESCRIPTION}
          lines={3}
          editable={!disabled}
          onChangeText={(seoDescription) => onChange({ seoDescription })}
        />
        <View role="group" aria-label="Example of a search result" style={styles.example}>
          <AppText variant="meta">About how it looks in search results</AppText>
          <AppText variant="meta" color={Colors.text} numberOfLines={1}>
            {address}
            {slugOf(form.title) || '…'}
          </AppText>
          <AppText color={Colors.link} numberOfLines={2} style={styles.title}>
            {title} | {APP_NAME}
          </AppText>
          <AppText variant="small">{text}</AppText>
        </View>
      </Panel>
    </PanelGroup>
  );
}

const styles = StyleSheet.create({
  example: { gap: 2, marginTop: Spacing.sm, padding: Spacing.md, borderWidth: 1, borderColor: Colors.border, maxWidth: 640 },
  title: { fontFamily: Fonts.medium, fontSize: 18, lineHeight: 24 },
});
