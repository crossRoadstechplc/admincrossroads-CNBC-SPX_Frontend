import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { StagePlayer } from '@/components/stage-player';
import { Thumbnail } from '@/components/thumbnail';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { formatDate } from '@/hooks/format';
import type { Content } from '@/lib/types';

import { Column, Columns, ItemTags } from './bits';
import { ChosenRow } from './chosen-list';
import { fromClock, toClock } from './formats';
import type { HomeForm } from './home-rules';
import type { Found } from './use-lookup';

/** The words for an item that may still be loading, or be gone. */
export function describeFound(found: Found<{ title: string; visibility: string }>, what: string) {
  if (found === undefined) return { title: 'Loading', warning: null };
  if (found === 'error') return { title: `This ${what} could not be loaded`, warning: null };
  if (found === null) return { title: `Deleted ${what}`, warning: `This ${what} was deleted. Choose another one.` };
  return {
    title: found.title,
    warning: found.visibility === 'private' ? `This ${what} is private. Visitors see the newest one here instead.` : null,
  };
}

/** The stage: which video plays on repeat, the words beside it, and which part of it. */
export function StageFields({
  form,
  video,
  errors,
  disabled,
  onChange,
  onChoose,
}: {
  form: HomeForm;
  video: Found<Content>;
  errors: { start?: string; end?: string };
  disabled: boolean;
  onChange: (change: Partial<HomeForm>) => void;
  onChoose: () => void;
}) {
  const [part, setPart] = useState<{ videoId: string; start: number; end: number | null; run: number } | null>(null);
  if (!form.videoId) {
    return (
      <View style={styles.box}>
        <AppText variant="small">No video chosen: the newest public video is shown.</AppText>
        <View style={styles.row}>
          <Button label="Choose a video" variant="secondary" disabled={disabled} onPress={onChoose} />
        </View>
      </View>
    );
  }

  const { title } = describeFound(video, 'video');
  const item = video && video !== 'error' ? video : null;
  const warning =
    video === null || item?.visibility === 'private'
      ? `This video ${item ? 'is private' : 'was deleted'}. Visitors see another video here, with its own title and from its start: your headline, summary and times are not used.`
      : null;
  const start = fromClock(form.start);
  const end = form.end.trim() ? fromClock(form.end) : null;
  const valid = start !== null && (!form.end.trim() || (end !== null && end > start));
  const playing = part && item && part.videoId === item.id ? part : null;
  return (
    <View style={styles.box}>
      <ChosenRow
        title={title}
        note={item ? formatDate(item.createdAt) : undefined}
        picture={item && <Thumbnail content={item} />}
        tags={item && <ItemTags visibility={item.visibility} isSample={item.isSample} />}
        warning={warning}
        actions={
          <>
            <Button label="Change" variant="secondary" compact aria-label="Change the stage video" disabled={disabled} onPress={onChoose} />
            <Button
              label="Remove"
              variant="ghost"
              compact
              aria-label="Remove the stage video"
              disabled={disabled}
              onPress={() => onChange({ videoId: null, headline: '', summary: '', start: '0:00', end: '' })}
            />
          </>
        }
      />
      <Field
        label="Headline"
        hint="Optional. Empty: the video’s own title."
        placeholder={item?.title}
        value={form.headline}
        maxLength={200}
        editable={!disabled}
        onChangeText={(headline) => onChange({ headline })}
      />
      <Field
        label="Summary"
        hint="Optional. Empty: the video’s own caption."
        placeholder={item?.caption}
        value={form.summary}
        maxLength={500}
        lines={2}
        editable={!disabled}
        onChangeText={(summary) => onChange({ summary })}
      />
      <Columns>
        <Column>
          <Field
            label="Start"
            hint="Minutes and seconds, such as 0:15"
            value={form.start}
            error={errors.start}
            editable={!disabled}
            autoCorrect={false}
            onChangeText={(text) => onChange({ start: text })}
          />
        </Column>
        <Column>
          <Field
            label="End"
            hint="Such as 0:45. Empty: to the end of the video"
            value={form.end}
            error={errors.end}
            editable={!disabled}
            autoCorrect={false}
            onChangeText={(text) => onChange({ end: text })}
          />
        </Column>
        <Column>
          <View style={styles.play}>
            <Button
              label={playing ? 'Play this part again' : 'Play this part'}
              variant="secondary"
              disabled={!valid || !item}
              onPress={() =>
                item && start !== null && setPart((old) => ({ videoId: item.id, start, end, run: (old?.run ?? 0) + 1 }))
              }
            />
          </View>
        </Column>
      </Columns>
      <AppText variant="small">This part plays again and again without sound. Visitors can turn the sound on or pause it.</AppText>
      {playing && item && (
        <View style={styles.preview}>
          <AppText variant="label" color={Colors.onPrimary}>
            {toClock(playing.start)} to {playing.end === null ? 'the end' : toClock(playing.end)}
          </AppText>
          <StagePlayer key={playing.run} video={item} startSeconds={playing.start} endSeconds={playing.end} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md },
  row: { flexDirection: 'row' },
  // Lines the button up with the boxes beside it, under their labels.
  play: { paddingTop: 26, alignItems: 'flex-start' },
  preview: { width: '100%', maxWidth: 420, padding: 12, gap: Spacing.sm, backgroundColor: Colors.primary },
});
