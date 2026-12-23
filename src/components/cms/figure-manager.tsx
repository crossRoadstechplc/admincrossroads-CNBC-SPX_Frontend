import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatAsOf } from '@/hooks/format';
import { api } from '@/lib/api';
import type { Figure, FigureInput } from '@/lib/types';

import { Column, Columns, ItemTags, MoveButtons, Saved, Tag, Toggle } from './bits';
import { DeleteDialog } from './delete-dialog';
import { FormDialog } from './form-dialog';
import { moved, showNumber } from './formats';
import { groupName, GROUPS } from './labels';
import { Select } from './select';
import { useSaveLatest } from './use-save-latest';

const toInput = (f: FigureInput): FigureInput => ({
  name: f.name,
  group: f.group,
  unit: f.unit,
  decimals: f.decimals,
  source: f.source,
  position: f.position,
  onBoard: f.onBoard,
  visible: f.visible,
  isSample: f.isSample,
});
const DECIMALS = ['0', '1', '2', '3', '4', '5', '6'].map((value) => ({ value, label: value }));

/** Which figures there are, what they are called, where they show and in which order. */
export function FigureManager({
  figures,
  onChange,
  onReload,
  onHistory,
}: {
  figures: Figure[];
  onChange: (update: (figures: Figure[]) => Figure[]) => void;
  onReload: () => void;
  onHistory: (id: string) => void;
}) {
  const [editing, setEditing] = useState<Figure | 'new' | null>(null);
  const [deleting, setDeleting] = useState<Figure | null>(null);
  const [error, setError] = useState<{ id: string; text: string } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  /** Positions as the server has them. */
  const positions = useRef(new Map(figures.map((f) => [f.id, f.position])));
  const order = useSaveLatest<Figure[]>(
    async (list) => {
      // Only what moved is sent.
      for (const figure of list.filter((f) => positions.current.get(f.id) !== f.position)) {
        await api.adminSaveFigure(figure.id, toInput(figure));
        positions.current.set(figure.id, figure.position);
      }
    },
    () => {
      positions.current.clear();
      onReload();
    },
  );
  function move(from: number, to: number) {
    const next = moved(figures, from, to).map((f, i) => ({ ...f, position: i + 1 }));
    setMessage(null);
    onChange(() => next);
    void order.push(next);
  }

  async function change(figure: Figure, part: Partial<FigureInput>) {
    setBusy(figure.id);
    setError(null);
    setMessage(null);
    try {
      const updated = await api.adminSaveFigure(figure.id, { ...toInput(figure), ...part });
      onChange((list) => list.map((f) => (f.id === updated.id ? updated : f)));
      setMessage(`${updated.name} saved.`);
    } catch (e) {
      setError({ id: figure.id, text: errorMessage(e) });
    }
    setBusy(null);
  }

  const locked = order.saving || busy !== null;
  return (
    <View style={styles.box}>
      <View style={styles.top}>
        <AppText variant="small" style={styles.intro}>
          The order here is the order on the homepage and the Market data page. The automatic dollar rate is always the large
          first one on the homepage.
        </AppText>
        <Button label="Add a figure" variant="secondary" compact disabled={locked} onPress={() => setEditing('new')} />
      </View>
      {order.error && <Notice tone="error">The order could not be saved. {order.error}</Notice>}
      <Saved>{message ?? (order.saving ? 'Saving the order.' : order.saved ? 'Order saved.' : null)}</Saved>
      {figures.length === 0 && <StateBlock title="No figures yet" message="Add the first one, such as an exchange rate." />}
      <View>
        {figures.map((figure, i) => (
          <View key={figure.id} style={styles.row}>
            <View style={styles.main}>
              <View style={styles.text}>
                <AppText variant="headlineSmall">{figure.name}</AppText>
                <AppText variant="meta">
                  {[groupName(figure.group), figure.unit, `Source: ${figure.source}`].filter(Boolean).join(' · ')}
                </AppText>
                <AppText variant="meta">
                  {figure.value === null || !figure.asOf
                    ? 'No value yet'
                    : `${showNumber(figure.value, figure.decimals)} on ${formatAsOf(figure.asOf, figure.automatic)}`}
                </AppText>
                {figure.automatic && <Tag tone="good">Automatic</Tag>}
                <ItemTags isSample={figure.isSample} />
              </View>
              <View style={styles.toggles}>
                <Toggle
                  label="On the homepage"
                  name={figure.name}
                  value={figure.onBoard}
                  disabled={locked}
                  onChange={(onBoard) => void change(figure, { onBoard })}
                />
                <Toggle
                  label="Shown to visitors"
                  name={figure.name}
                  value={figure.visible}
                  disabled={locked}
                  onChange={(visible) => void change(figure, { visible })}
                />
              </View>
              <View style={styles.actions}>
                <MoveButtons name={figure.name} index={i} count={figures.length} disabled={busy !== null} onMove={move} />
                <Button label="Edit" variant="secondary" compact aria-label={`Edit ${figure.name}`} disabled={locked} onPress={() => setEditing(figure)} />
                <Button label="History" variant="ghost" compact aria-label={`History of ${figure.name}`} onPress={() => onHistory(figure.id)} />
                {!figure.automatic && (
                  <Button label="Delete" variant="ghost" compact aria-label={`Delete ${figure.name}`} disabled={locked} onPress={() => setDeleting(figure)} />
                )}
              </View>
            </View>
            {figure.onBoard && !figure.visible && (
              <AppText variant="small" color={Colors.destructiveStrong}>
                Hidden figures do not show on the homepage either.
              </AppText>
            )}
            {error?.id === figure.id && <Notice tone="error">{error.text}</Notice>}
          </View>
        ))}
      </View>
      {editing && (
        <FigureForm
          figure={editing === 'new' ? null : editing}
          position={Math.max(0, ...figures.map((f) => f.position)) + 1}
          onClose={() => setEditing(null)}
          onSaved={(figure) => {
            positions.current.set(figure.id, figure.position);
            onChange((list) => (list.some((f) => f.id === figure.id) ? list.map((f) => (f.id === figure.id ? figure : f)) : [...list, figure]));
            setMessage(`${figure.name} saved.`);
          }}
        />
      )}
      <DeleteDialog
        item={deleting}
        title="Delete this figure?"
        message={(figure) =>
          `${figure.name} will be removed with all its past values, also from topics and articles. This cannot be undone. To only take it off the site, switch off "Shown to visitors".`
        }
        onDelete={async (figure) => {
          await api.adminDeleteFigure(figure.id);
          onChange((list) => list.filter((f) => f.id !== figure.id));
          setMessage(`${figure.name} deleted.`);
        }}
        onClose={() => setDeleting(null)}
      />
    </View>
  );
}

function FigureForm({
  figure,
  position,
  onSaved,
  onClose,
}: {
  figure: Figure | null;
  position: number;
  onSaved: (figure: Figure) => void;
  onClose: () => void;
}) {
  const [initial] = useState<FigureInput>(() =>
    figure
      ? toInput(figure)
      : { name: '', group: 'currency', unit: '', decimals: 2, source: '', position, onBoard: false, visible: true, isSample: false },
  );
  const [form, setForm] = useState(initial);
  const [tried, setTried] = useState(false);
  const set = (part: Partial<FigureInput>) => setForm((f) => ({ ...f, ...part }));
  return (
    <FormDialog
      title={figure ? 'Edit figure' : 'Add a figure'}
      dirty={JSON.stringify(form) !== JSON.stringify(initial)}
      onClose={onClose}
      save={async () => {
        setTried(true);
        if (!form.name.trim() || !form.source.trim()) return false;
        onSaved(await api.adminSaveFigure(figure?.id ?? null, { ...form, name: form.name.trim(), unit: form.unit.trim(), source: form.source.trim() }));
        return true;
      }}>
      <Field
        label="Name"
        hint="Such as US dollar"
        value={form.name}
        maxLength={100}
        error={tried && !form.name.trim() ? 'Enter a name.' : null}
        onChangeText={(name) => set({ name })}
      />
      {figure?.automatic ? (
        <AppText variant="small">
          The values arrive automatically from {figure.source}, so the group, unit, decimals and source cannot be changed.
        </AppText>
      ) : (
        <>
          <Columns>
            <Column>
              <Select label="Group" options={GROUPS} value={form.group} onChange={(group) => set({ group })} />
            </Column>
            <Column>
              <Select label="Decimals" options={DECIMALS} value={String(form.decimals)} onChange={(decimals) => set({ decimals: Number(decimals) })} />
            </Column>
          </Columns>
          <Field label="Unit" hint="Such as ETB, USD per pound or %" value={form.unit} maxLength={30} onChangeText={(unit) => set({ unit })} />
          <Field
            label="Source"
            hint="Always shown to visitors, such as National Bank of Ethiopia"
            value={form.source}
            maxLength={100}
            error={tried && !form.source.trim() ? 'Enter where the values come from.' : null}
            onChangeText={(source) => set({ source })}
          />
        </>
      )}
      <Toggle label="On the homepage" value={form.onBoard} onChange={(onBoard) => set({ onBoard })} />
      <Toggle label="Shown to visitors" value={form.visible} onChange={(visible) => set({ visible })} />
      {!figure?.automatic && (
        <Toggle label="This is a sample" hint="Shows a Sample label to visitors." value={form.isSample} onChange={(isSample) => set({ isSample })} />
      )}
    </FormDialog>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.md },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  intro: { flexGrow: 1, flexShrink: 1, flexBasis: 240 },
  row: { borderBottomWidth: 1, borderBottomColor: Colors.border, paddingVertical: 12, gap: Spacing.sm },
  main: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.md, rowGap: Spacing.sm },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 230, gap: 3 },
  toggles: { flexGrow: 0, flexBasis: 180 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', flexShrink: 1, alignItems: 'center', gap: Spacing.sm },
});
