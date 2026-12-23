import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View, type TextInput } from 'react-native';

import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { plural } from '@/hooks/format';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import { api } from '@/lib/api';
import type { Figure, FigureValue } from '@/lib/types';

import { Saved, Tag } from './bits';
import { around, changePercent, isUnusual } from './daily-rules';
import { formatDateTime, fromLocalParts, readNumber, showNumber, showPercent } from './formats';
import { groupName } from './labels';
import { NumberInput } from './number-input';
import { WhenFields } from './when-fields';

/** Allows a little for clocks that differ. */
const isFuture = (date: Date) => date.getTime() > Date.now() + 10 * 60_000;

/** One value for every figure, typed from top to bottom and saved together. */
export function DailyEntry({
  figures: all,
  values,
  when,
  onValues,
  onWhen,
  onSaved,
}: {
  figures: Figure[];
  /** As typed, by figure id. Kept by the page, so that they survive a look at another tab. */
  values: Record<string, string>;
  when: { date: string; time: string };
  onValues: (update: (values: Record<string, string>) => Record<string, string>) => void;
  onWhen: (when: { date: string; time: string }) => void;
  onSaved: (figure: Figure) => void;
}) {
  const figures = all.filter((figure) => !figure.automatic);
  const automatic = all.filter((figure) => figure.automatic);
  const desktop = useBreakpoint() === 'desktop';
  const inputs = useRef(new Map<string, ComponentRef<typeof TextInput>>());
  const [histories, setHistories] = useState<Record<string, FigureValue[]>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState<{ tone: 'saved' | 'error'; text: string } | null>(null);

  const at = fromLocalParts(when.date, when.time);
  // The clock is read when it matters, which is when saving.
  const [tooLate, setTooLate] = useState(false);
  const whenError = !at ? 'Enter a date and a time.' : tooLate ? 'This time is in the future.' : null;

  // Older values are needed only to enter a time that already has newer ones.
  const wanted = at ? figures.filter((f) => f.asOf && Date.parse(f.asOf) >= at.getTime()).map((f) => `${f.id} ${f.asOf}`) : [];
  const key = wanted.filter((k) => !histories[k]).join('|');
  useEffect(() => {
    let active = true;
    for (const k of key ? key.split('|') : []) {
      api.getFigureHistory(k.split(' ')[0]).then(
        (list) => active && setHistories((all) => ({ ...all, [k]: list })),
        // Without it there is only no comparison.
        () => active && setHistories((all) => ({ ...all, [k]: [] })),
      );
    }
    return () => {
      active = false;
    };
  }, [key]);

  const rows = figures.map((figure) => {
    const text = values[figure.id] ?? '';
    const value = text.trim() ? readNumber(text) : null;
    const { before, replaces } = at ? around(figure, histories[`${figure.id} ${figure.asOf}`], at) : { before: null, replaces: null };
    const percent = value !== null && before ? changePercent(value, before.value) : null;
    return {
      figure,
      text,
      value,
      before,
      replaces,
      percent,
      unusual: isUnusual(figure.group, percent),
      problem: text.trim() && value === null ? 'Write a number such as 1,234.56' : (errors[figure.id] ?? null),
    };
  });
  const filled = rows.filter((r) => r.text.trim());
  const unusual = filled.filter((r) => r.unusual);

  function check() {
    setMessage(null);
    const late = Boolean(at && isFuture(at));
    setTooLate(late);
    if (!at || late) return setMessage({ tone: 'error', text: 'Correct the date and time first.' });
    if (filled.some((r) => r.value === null)) return setMessage({ tone: 'error', text: 'Correct the values marked in red first.' });
    if (!filled.length) return setMessage({ tone: 'error', text: 'Enter at least one value.' });
    if (unusual.length) return setConfirming(true);
    void save();
  }

  async function save() {
    if (!at) return;
    setSaving(true);
    setErrors({});
    let done = 0;
    const failed: Record<string, string> = {};
    // One at a time, so that a lost connection leaves the rest in the boxes to try again.
    for (const { figure, value } of filled) {
      if (value === null) continue;
      try {
        const updated = await api.adminAddFigureValue(figure.id, { asOf: at.toISOString(), value });
        done++;
        onSaved(updated);
        onValues((all) => ({ ...all, [figure.id]: '' }));
      } catch (e) {
        failed[figure.id] = errorMessage(e);
      }
    }
    setHistories({});
    setErrors(failed);
    setSaving(false);
    setConfirming(false);
    const bad = Object.keys(failed).length;
    setMessage(
      bad
        ? { tone: 'error', text: `${plural(done, 'value')} saved. ${plural(bad, 'value')} could not be saved and can be tried again.` }
        : { tone: 'saved', text: `${plural(done, 'value')} saved for ${formatDateTime(at.toISOString())}.` },
    );
  }

  function next(index: number) {
    const following = figures[index + 1];
    if (following) inputs.current.get(following.id)?.focus();
  }

  const leftOut = automatic.length > 0 && (
    <AppText variant="small">
      Not in this list, because {automatic.length === 1 ? 'its values arrive' : 'their values arrive'} automatically:{' '}
      {automatic.map((figure) => `${figure.name} (${figure.source})`).join(', ')}.
    </AppText>
  );
  if (!figures.length) {
    return (
      <View style={styles.box}>
        {leftOut}
        <StateBlock title="Nothing to enter" message="Add a figure under Figures to enter its values here." />
      </View>
    );
  }
  return (
    <View style={styles.box}>
      <WhenFields
        date={when.date}
        time={when.time}
        error={whenError}
        onChange={(date, time) => {
          setTooLate(false);
          onWhen({ date, time });
        }}
      />
      <AppText variant="small">
        The time is on your own clock. Type a value and press Enter for the next one. Boxes left empty are not changed.
      </AppText>
      {leftOut}
      <View role="table" aria-label="Values">
        {desktop && (
          <View role="row" style={[styles.row, styles.head]}>
            <AppText role="columnheader" variant="label" style={styles.name}>
              Figure
            </AppText>
            <AppText role="columnheader" variant="label" style={[styles.before, styles.right]}>
              Before
            </AppText>
            <AppText role="columnheader" variant="label" style={[styles.input, styles.right]}>
              New value
            </AppText>
            <AppText role="columnheader" variant="label" style={[styles.change, styles.right]}>
              Change
            </AppText>
          </View>
        )}
        {rows.map(({ figure, text, before, replaces, percent, unusual: odd, problem }, index) => (
          <View key={figure.id} role="row" style={styles.group}>
            <View style={[styles.row, !desktop && styles.wrap]}>
              <View role="cell" style={[styles.name, !desktop && styles.full]}>
                <AppText variant="headlineSmall">{figure.name}</AppText>
                <AppText variant="meta">
                  {[groupName(figure.group), figure.unit].filter(Boolean).join(' · ')}
                  {figure.visible ? '' : ' · hidden from visitors'}
                </AppText>
              </View>
              <View role="cell" style={[styles.before, desktop && styles.end]}>
                <AppText variant="label" style={styles.number}>
                  {before ? showNumber(before.value, figure.decimals) : before === undefined ? '...' : 'None'}
                </AppText>
                {before && <AppText variant="meta">{formatDateTime(before.asOf)}</AppText>}
              </View>
              <View role="cell" style={styles.input}>
                <NumberInput
                  ref={(element) => {
                    if (element) inputs.current.set(figure.id, element);
                    else inputs.current.delete(figure.id);
                  }}
                  label={`New value of ${figure.name}`}
                  invalid={Boolean(problem)}
                  value={text}
                  editable={!saving}
                  returnKeyType={index < figures.length - 1 ? 'next' : 'done'}
                  submitBehavior="submit"
                  onSubmitEditing={() => next(index)}
                  onChangeText={(typed) => {
                    setMessage(null);
                    onValues((all) => ({ ...all, [figure.id]: typed }));
                    if (errors[figure.id]) setErrors((all) => ({ ...all, [figure.id]: '' }));
                  }}
                />
              </View>
              <View role="cell" style={[styles.change, styles.end]}>
                {percent !== null && (
                  <AppText
                    variant="label"
                    color={percent > 0 ? Colors.up : percent < 0 ? Colors.down : Colors.muted}
                    style={styles.number}>
                    {showPercent(percent)}
                  </AppText>
                )}
              </View>
            </View>
            {(problem || odd || replaces !== null) && (
              <View aria-live="polite" style={styles.notes}>
                {problem ? (
                  <AppText variant="small" color={Colors.destructiveStrong}>
                    {problem}
                  </AppText>
                ) : (
                  <>
                    {odd && (
                      <>
                        <Tag tone="warning">Unusual change</Tag>
                        <AppText variant="small" color={Colors.destructiveStrong}>
                          Check for a typing mistake.
                        </AppText>
                      </>
                    )}
                    {replaces !== null && (
                      <AppText variant="small">
                        There is already a value at this time: {showNumber(replaces, figure.decimals)}. A new one replaces it.
                      </AppText>
                    )}
                  </>
                )}
              </View>
            )}
          </View>
        ))}
      </View>
      {message?.tone === 'error' && <Notice tone="error">{message.text}</Notice>}
      <Saved>{message?.tone === 'saved' ? message.text : null}</Saved>
      <View style={styles.actions}>
        <Button
          label={filled.length ? `Save ${plural(filled.length, 'value')}` : 'Save values'}
          loading={saving}
          disabled={!filled.length}
          onPress={check}
        />
      </View>
      <Dialog
        open={confirming}
        title="Are these values right?"
        message="These changed much more than usual since the value before."
        confirmLabel="Yes, save them"
        cancelLabel="Go back"
        busy={saving}
        onConfirm={() => void save()}
        onClose={() => setConfirming(false)}>
        {unusual.map(({ figure, value, before, percent }) => (
          <AppText key={figure.id} variant="label">
            {figure.name}: {before && showNumber(before.value, figure.decimals)} to {value !== null && showNumber(value, figure.decimals)} (
            {percent !== null && showPercent(percent)})
          </AppText>
        ))}
      </Dialog>
    </View>
  );
}

const styles = StyleSheet.create({
  // Narrow enough for the eye to follow a row.
  box: { gap: Spacing.md, width: '100%', maxWidth: 800 },
  head: { borderBottomWidth: 2, borderBottomColor: Colors.primary, paddingBottom: Spacing.sm },
  group: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 10, gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center', columnGap: Spacing.md, rowGap: 6 },
  wrap: { flexWrap: 'wrap' },
  name: { flexGrow: 3, flexShrink: 1, flexBasis: 200, minWidth: 0 },
  full: { flexBasis: '100%' },
  before: { flexGrow: 1, flexShrink: 1, flexBasis: 90, minWidth: 0 },
  input: { flexGrow: 0, flexShrink: 0, flexBasis: 136 },
  change: { flexGrow: 0, flexShrink: 0, flexBasis: 72 },
  end: { alignItems: 'flex-end' },
  right: { textAlign: 'right' },
  number: { fontVariant: ['tabular-nums'] },
  notes: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  actions: { flexDirection: 'row', justifyContent: 'flex-end' },
});
