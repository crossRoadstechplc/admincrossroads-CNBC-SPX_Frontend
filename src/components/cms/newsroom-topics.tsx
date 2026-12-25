import { useRef, type RefObject } from 'react';
import { StyleSheet, View, type HostInstance, type TextInputInstance } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { AppText } from '@/components/ui/text';
import { Colors, Radius, Spacing } from '@/constants/theme';

const ALWAYS = ['Business', 'Ethiopia'];
const MOST = 10;

export const tidyTopic = (text: string) => text.replace(/\s+/g, ' ').trim();

/** Why this topic cannot be added, in plain words. The server has the same rules. */
export function topicError(topic: string, topics: readonly string[]): string | null {
  const same = (other: string) => other.toLowerCase() === topic.toLowerCase();
  if (topic.length < 2) return 'Too short. Enter at least 2 characters.';
  if (topic.length > 60) return `Too long. Use at most 60 characters, now there are ${topic.length}.`;
  if (ALWAYS.some(same)) return 'This topic is always included.';
  if (topics.some(same)) return 'This topic is already in the list.';
  if (topics.length >= MOST) return `There are ${MOST} added topics already. Remove one first.`;
  return null;
}

/** What a round started by hand looks for. */
export function NewsroomTopics({
  topics,
  text,
  error,
  field,
  onText,
  onAdd,
  onRemove,
}: {
  topics: string[];
  text: string;
  error: string | null;
  field: RefObject<TextInputInstance | null>;
  onText: (text: string) => void;
  onAdd: () => void;
  onRemove: (topic: string) => void;
}) {
  const buttons = useRef(new Map<string, HostInstance>());

  function remove(topic: string) {
    // The pressed button goes away, so the focus moves on first.
    const index = topics.indexOf(topic);
    const next = buttons.current.get(topics[index + 1] ?? topics[index - 1]);
    (next ?? field.current)?.focus();
    onRemove(topic);
  }

  return (
    <View role="group" aria-label="Topics" style={styles.all}>
      <View style={styles.words}>
        <AppText variant="label">Topics</AppText>
        <AppText variant="small">Business and Ethiopia are always included. Topics you add are used only when fetching by hand.</AppText>
      </View>
      <View role="list" style={styles.list}>
        {ALWAYS.map((topic) => (
          <View key={topic} role="listitem" style={[styles.topic, styles.always]}>
            <AppText variant="label">{topic}</AppText>
            <AppText variant="small">Always</AppText>
          </View>
        ))}
        {topics.map((topic) => (
          <View key={`added ${topic}`} role="listitem" style={styles.topic}>
            <AppText variant="label" style={styles.name}>
              {topic}
            </AppText>
            <Button
              ref={(node: HostInstance | null) => {
                if (node) buttons.current.set(topic, node);
                else buttons.current.delete(topic);
              }}
              label="Remove"
              aria-label={`Remove ${topic}`}
              variant="ghost"
              compact
              onPress={() => remove(topic)}
            />
          </View>
        ))}
      </View>
      <View style={styles.add}>
        <View style={styles.field}>
          <Field
            ref={field}
            label="Add a topic"
            placeholder="Such as coffee exports"
            value={text}
            error={error}
            submitBehavior="submit"
            // The web build only knows the older name. Without it, Enter takes the focus out of the field.
            blurOnSubmit={false}
            onChangeText={onText}
            onSubmitEditing={onAdd}
          />
        </View>
        <View style={styles.button}>
          <Button label="Add" aria-label="Add topic" variant="secondary" onPress={onAdd} />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  all: { gap: 12 },
  words: { gap: 2 },
  list: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  topic: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm, maxWidth: '100%', paddingLeft: 12, borderWidth: 1, borderColor: Colors.border, borderRadius: Radius },
  always: { paddingRight: 12, paddingVertical: Spacing.sm, backgroundColor: Colors.surface },
  name: { flexShrink: 1, overflowWrap: 'anywhere' } as object,
  add: { flexDirection: 'row', alignItems: 'flex-start', gap: Spacing.sm, maxWidth: 480 },
  field: { flex: 1, minWidth: 0 },
  // Level with the field, below its label.
  button: { paddingTop: 26 },
});
