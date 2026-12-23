import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';

import { Button } from './ui/button';
import { Notice } from './ui/notice';

/** The end of a list from usePaged: what went wrong with the last part, and the button for the next one. */
export function LoadMore({
  list,
}: {
  list: { error: string | null; hasMore: boolean; loadingMore: boolean; loadMore: () => Promise<void> };
}) {
  if (!list.error && !list.hasMore) return null;
  return (
    <View style={styles.wrap}>
      {list.error && <Notice tone="error">{list.error}</Notice>}
      {list.hasMore && (
        <Button
          label="Load more"
          variant="secondary"
          loading={list.loadingMore}
          onPress={() => void list.loadMore()}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({ wrap: { alignItems: 'center', gap: Spacing.md } });
