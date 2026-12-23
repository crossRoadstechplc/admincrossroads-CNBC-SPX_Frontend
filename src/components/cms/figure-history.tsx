import { useCallback, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { formatAsOf } from '@/hooks/format';
import { api } from '@/lib/api';
import type { Figure, FigureValue } from '@/lib/types';

import { Saved } from './bits';
import { changePercent } from './daily-rules';
import { DeleteDialog } from './delete-dialog';
import { formatDateTime, showNumber, showPercent } from './formats';
import { Select } from './select';
import { useAdminData } from './use-admin-data';

const FIRST = 30;

/** Every value of one figure, newest first, to find and delete mistakes. */
export function FigureHistory({
  figures,
  chosen,
  onChoose,
  onDeleted,
}: {
  figures: Figure[];
  chosen: string | null;
  onChoose: (id: string) => void;
  onDeleted: () => void;
}) {
  const figure = figures.find((f) => f.id === chosen) ?? figures[0];
  if (!figure) return <StateBlock title="No figures yet" message="Add the first one under Figures." />;
  return (
    <View style={styles.box}>
      <View style={styles.choose}>
        <Select label="Figure" options={figures.map((f) => ({ value: f.id, label: f.name }))} value={figure.id} onChange={onChoose} />
      </View>
      <AppText variant="small">
        {figure.automatic
          ? `These values arrive automatically from ${figure.source}. They cannot be added or deleted here.`
          : 'To correct a value, enter the right one under Today’s values with the same date and time.'}
      </AppText>
      <Values key={figure.id} figure={figure} onDeleted={onDeleted} />
    </View>
  );
}

function Values({ figure, onDeleted }: { figure: Figure; onDeleted: () => void }) {
  const load = useCallback(() => api.getFigureHistory(figure.id), [figure.id]);
  const { data, error, retry, setData } = useAdminData(load);
  const [all, setAll] = useState(false);
  const [deleting, setDeleting] = useState<FigureValue | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  if (error && !data) return <StateBlock title="The values could not be loaded" message={error} onRetry={retry} />;
  if (!data) return <StateBlock loading />;
  if (!data.length) return <StateBlock title="No values yet" message={figure.automatic ? 'The first one arrives with the next check.' : 'Enter the first one under Today’s values.'} />;

  const rows = data.map((value, i) => ({ value, percent: i ? changePercent(value.value, data[i - 1].value) : null })).reverse();
  const show = (value: FigureValue) => `${showNumber(value.value, figure.decimals)}${figure.unit ? ` ${figure.unit}` : ''}`;
  return (
    <View style={styles.box}>
      <Saved>{message}</Saved>
      <View role="table" aria-label={`Values of ${figure.name}`}>
        {(all ? rows : rows.slice(0, FIRST)).map(({ value, percent }) => (
          <View key={value.id} role="row" style={styles.row}>
            <AppText role="cell" variant="small" color={Colors.text} style={styles.when}>
              {formatAsOf(value.asOf, figure.automatic)}
            </AppText>
            <AppText role="cell" variant="label" style={styles.value}>
              {show(value)}
            </AppText>
            <AppText
              role="cell"
              variant="small"
              color={percent === null || percent === 0 ? Colors.muted : percent > 0 ? Colors.up : Colors.down}
              style={styles.change}>
              {percent === null ? '' : showPercent(percent)}
            </AppText>
            {!figure.automatic && (
              <Button
                label="Delete"
                variant="ghost"
                compact
                aria-label={`Delete the value of ${formatDateTime(value.asOf)}`}
                onPress={() => setDeleting(value)}
              />
            )}
          </View>
        ))}
      </View>
      {!all && rows.length > FIRST && (
        <View style={styles.more}>
          <Button label={`Show all ${rows.length} values`} variant="secondary" onPress={() => setAll(true)} />
        </View>
      )}
      <DeleteDialog
        item={deleting}
        title="Delete this value?"
        message={(value) => `${figure.name}, ${show(value)} on ${formatDateTime(value.asOf)}. This cannot be undone.`}
        onDelete={async (value) => {
          await api.adminDeleteFigureValue(value.id);
          setData((list) => list.filter((v) => v.id !== value.id));
          setMessage('Value deleted.');
          onDeleted();
        }}
        onClose={() => setDeleting(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md },
  choose: { maxWidth: 360 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: Spacing.xs,
    minHeight: 44,
  },
  when: { flexGrow: 1, flexShrink: 1, flexBasis: 90 },
  value: { flexGrow: 1, flexShrink: 1, flexBasis: 80, textAlign: 'right', fontVariant: ['tabular-nums'] },
  change: { flexBasis: 64, flexShrink: 0, textAlign: 'right', fontVariant: ['tabular-nums'] },
  more: { alignItems: 'center' },
});
