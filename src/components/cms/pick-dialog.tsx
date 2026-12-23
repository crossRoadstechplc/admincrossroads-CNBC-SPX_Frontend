import { useCallback, useState, type ReactNode } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Notice, StateBlock } from '@/components/ui/notice';
import { SectionTitle } from '@/components/ui/section-title';
import { AppText } from '@/components/ui/text';
import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { plural } from '@/hooks/format';
import { useShortWindow } from '@/hooks/use-breakpoint';
import { usePaged } from '@/hooks/use-paged';
import type { Page } from '@/lib/types';

import { matches } from './formats';

export interface PickRow {
  title: string;
  /** Smaller line under the title. Searched too. */
  note?: string;
  picture?: ReactNode;
  tags?: ReactNode;
}

interface PickProps<T> {
  title: string;
  /** Must be stable. */
  load: (cursor?: string) => Promise<Page<T>>;
  row: (item: T) => PickRow;
  chosen: readonly string[];
  /** More than one can be chosen. Without it, choosing closes the list. */
  max?: number;
  onPick: (item: T) => void;
  onRemove?: (item: T) => void;
  onClose: () => void;
}

/** A searchable list to choose items from. Mounted only while open, so it always starts fresh. */
export function PickDialog<T extends { id: string }>({ open, ...rest }: PickProps<T> & { open: boolean }) {
  return (
    <Modal visible={open} transparent animationType="fade" aria-label={rest.title} onRequestClose={rest.onClose}>
      {open && <PickList {...rest} />}
    </Modal>
  );
}

function PickList<T extends { id: string }>({ title, load, row, chosen, max, onPick, onRemove, onClose }: PickProps<T>) {
  const { items, status, error, hasMore, loadingMore, loadMore, reload } = usePaged(load);
  const [search, setSearch] = useState('');
  const short = useShortWindow();
  const full = max !== undefined && chosen.length >= max;
  const shown = items
    .map((item) => ({ item, look: row(item) }))
    .filter(({ look }) => matches(search, look.title, look.note));

  function press(item: T) {
    if (chosen.includes(item.id)) {
      if (max !== undefined) onRemove?.(item);
      else onClose();
      return;
    }
    if (full) return;
    onPick(item);
    if (max === undefined) onClose();
  }

  const top = (
    <View style={styles.top}>
      <SectionTitle action={<Button label={max === undefined ? 'Cancel' : 'Done'} variant={max === undefined ? 'secondary' : 'primary'} compact onPress={onClose} />}>
        {title}
      </SectionTitle>
      <Field label="Search" value={search} onChangeText={setSearch} autoFocus autoCorrect={false} />
      <View aria-live="polite">
        {max !== undefined && (
          <AppText variant="small">
            {chosen.length} of {max} chosen{full ? '. Remove one to choose another.' : ''}
          </AppText>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.overlay}>
      <View style={styles.card}>
        {!short && top}
        <ScrollView style={styles.scroll} contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
          {short && top}
          {status === 'loading' && <StateBlock loading />}
          {status === 'error' && (
            <StateBlock title="The list could not be loaded" message={error ?? undefined} onRetry={() => void reload()} />
          )}
          {status === 'ready' && shown.length === 0 && (
            <StateBlock title={items.length ? 'Nothing matches' : 'Nothing to choose from yet'} />
          )}
          {shown.map(({ item, look }) => {
            const on = chosen.includes(item.id);
            const off = full && !on;
            const toggle = { 'aria-pressed': on };
            return (
              <Pressable
                key={item.id}
                role="button"
                {...toggle}
                aria-disabled={off || undefined}
                onPress={() => press(item)}
                style={(state) => [
                  styles.row,
                  ((state as { hovered?: boolean }).hovered || state.pressed) && !off && styles.rowOver,
                  on && styles.rowOn,
                  off && styles.rowOff,
                ]}>
                {look.picture && <View style={styles.picture}>{look.picture}</View>}
                <View style={styles.text}>
                  <AppText variant="headlineSmall" numberOfLines={2}>
                    {look.title}
                  </AppText>
                  {look.note && (
                    <AppText variant="meta" numberOfLines={2}>
                      {look.note}
                    </AppText>
                  )}
                  {look.tags && <View style={styles.tags}>{look.tags}</View>}
                </View>
                <AppText variant="label" color={Colors.primary}>
                  {on ? (max === undefined ? 'Chosen' : 'Remove') : off ? '' : 'Choose'}
                </AppText>
              </Pressable>
            );
          })}
          {status === 'ready' && error && <Notice tone="error">{error}</Notice>}
          {status === 'ready' && hasMore && (
            <View style={styles.more}>
              {search.trim() !== '' && <AppText variant="small">Searched the newest {plural(items.length, 'item')}.</AppText>}
              <Button label="Load more" variant="secondary" loading={loadingMore} onPress={() => void loadMore()} />
            </View>
          )}
        </ScrollView>
      </View>
    </View>
  );
}

/** Turns a call that answers with everything at once into the pages the dialog expects. Stable for a stable `list`. */
export function useWhole<T>(list: () => Promise<T[]>): () => Promise<Page<T>> {
  return useCallback(async () => ({ items: await list(), nextCursor: null }), [list]);
}

const styles = StyleSheet.create({
  overlay: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: Spacing.md, backgroundColor: Colors.overlay },
  card: { width: '100%', maxWidth: 640, height: '100%', maxHeight: 720, borderRadius: Radius, backgroundColor: Colors.background, overflow: 'hidden' },
  top: { paddingHorizontal: Spacing.md, paddingBottom: 12, gap: 12, borderBottomWidth: 1, borderBottomColor: Colors.border },
  scroll: { flex: 1 },
  list: { paddingBottom: Spacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowOver: { backgroundColor: Colors.surface },
  rowOn: { backgroundColor: Colors.surface },
  rowOff: { opacity: 0.55 },
  picture: { width: 88 },
  text: { flex: 1, gap: 2, minWidth: 0 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingTop: 2 },
  more: { padding: Spacing.md, gap: Spacing.sm, alignItems: 'center' },
});
