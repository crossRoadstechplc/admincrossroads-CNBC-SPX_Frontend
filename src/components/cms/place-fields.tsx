import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { Choice } from '@/components/ui/choice';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import type { HomePlace } from '@/lib/types';

import { LevelSelect, TopicSelect } from './article-fields';
import type { ArticleField, ArticleForm } from './article-rules';
import { levelName } from './labels';
import { Section } from './page';

const FIVE_LINE = 200;
const HOME = [
  { value: 'none', label: 'Not on the homepage' },
  { value: 'five', label: 'Today in five' },
  { value: 'top', label: 'Top story' },
] as const satisfies readonly { value: HomePlace; label: string }[];
const HOME_NOTES: Partial<Record<HomePlace, string>> = {
  five: 'With five already there, the last one makes room.',
  top: 'Replaces the top story visitors see now.',
};

export interface Place {
  homePlace: HomePlace;
  fiveLine: string;
}

/** The pages by name, for the summary and for the question before publishing. */
export function pageNames(form: ArticleForm, place: Place, topicName: string | null): string[] {
  return [
    form.kind === 'opinion' ? 'Opinion' : '',
    form.kind === 'explainer' ? (form.level ? `Learn, step ${levelName(form.level)}` : 'Learn') : '',
    topicName ? `${topicName}` : '',
    place.homePlace === 'top' ? 'the homepage as top story' : place.homePlace === 'five' ? 'the homepage in Today in five' : '',
  ].filter(Boolean);
}

/** The suggested pages. Each one can be changed. */
export function PlaceFields({
  form,
  errors,
  place,
  reason,
  disabled,
  onForm,
  onPlace,
}: {
  form: ArticleForm;
  errors: Partial<Record<ArticleField, string>>;
  place: Place;
  reason: string;
  disabled: boolean;
  onForm: (change: Partial<ArticleForm>) => void;
  onPlace: (place: Place) => void;
}) {
  return (
    <Section title="Where it will appear">
      {reason.trim() !== '' && (
        <View style={styles.reason}>
          <AppText variant="small" color={Colors.text}>
            <AppText variant="label">Why these pages: </AppText>
            {reason}
          </AppText>
        </View>
      )}
      <View role="list" style={styles.list}>
        <Row name="Category page">
          <TopicSelect form={form} error={errors.topic} disabled={disabled} onChange={onForm} />
        </Row>
        {form.kind === 'explainer' && (
          <Row name="Learn page">
            <LevelSelect form={form} error={errors.level} disabled={disabled} onChange={onForm} />
          </Row>
        )}
        <Row name="Homepage">
          <Choice
            label="Place on the homepage"
            options={HOME}
            value={place.homePlace}
            disabled={disabled}
            onChange={(homePlace) => onPlace({ ...place, homePlace })}
          />
          {HOME_NOTES[place.homePlace] && <AppText variant="small">{HOME_NOTES[place.homePlace]}</AppText>}
          {place.homePlace === 'five' && (
            <Field
              label="Line for Today in five"
              placeholder={form.title}
              hint={`${place.fiveLine.length} of ${FIVE_LINE} characters.`}
              value={place.fiveLine}
              maxLength={FIVE_LINE}
              editable={!disabled}
              onChangeText={(fiveLine) => onPlace({ ...place, fiveLine })}
            />
          )}
          {place.homePlace !== 'none' && <AppText variant="small">Save does not keep this place. Publish uses it.</AppText>}
        </Row>
      </View>
    </Section>
  );
}

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <View role="listitem" style={styles.row}>
      <AppText variant="headlineSmall" level={3} style={styles.name}>
        {name}
      </AppText>
      <View style={styles.value}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  reason: { backgroundColor: Colors.surface, borderLeftWidth: 4, borderLeftColor: Colors.accent, paddingHorizontal: 12, paddingVertical: 10 },
  list: { gap: Spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.md, rowGap: Spacing.sm, borderTopWidth: 1, borderTopColor: Colors.border, paddingTop: 12, paddingBottom: Spacing.sm },
  name: { width: 120 },
  value: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, gap: Spacing.sm },
});
