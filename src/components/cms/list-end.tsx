import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { plural } from '@/hooks/format';

/** Under a paged list: a failed page, and the button for the next one. Says so when a search covers only part of it. */
export function ListEnd({
  ready,
  error,
  count,
  narrowed,
  hasMore,
  loading,
  onMore,
}: {
  ready: boolean;
  error: string | null;
  /** How many items are loaded. */
  count: number;
  /** The loaded items are searched or filtered here, not by the server. */
  narrowed: boolean;
  hasMore: boolean;
  loading: boolean;
  onMore: () => void;
}) {
  if (!ready) return null;
  return (
    <>
      {error && <Notice tone="error">{error}</Notice>}
      {hasMore && (
        <View style={styles.end}>
          {narrowed && (
            <AppText variant="small">Only the newest {plural(count, 'item')} were searched. Load more to search further.</AppText>
          )}
          <Button label="Load more" variant="secondary" loading={loading} onPress={onMore} />
        </View>
      )}
    </>
  );
}

const styles = StyleSheet.create({ end: { alignItems: 'center', gap: Spacing.sm } });
