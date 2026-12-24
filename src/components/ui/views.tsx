import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { formatShort, plural } from '@/hooks/format';

import { Icon } from './icon';
import { AppText, type AppTextProps } from './text';

/** How often a video was played here: an eye and a number. Nothing when the server does not say. */
export function Views({
  count,
  variant = 'meta',
  color = Colors.muted,
}: {
  count: number | undefined;
  variant?: AppTextProps['variant'];
  color?: string;
}) {
  if (count === undefined) return null;
  return (
    <View accessible role="img" aria-label={plural(count, 'view')} style={styles.views}>
      <Icon name="eye" size={variant === 'meta' ? 14 : 18} color={color} />
      <AppText variant={variant} color={color}>
        {formatShort(count)}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({ views: { flexDirection: 'row', alignItems: 'center', gap: 4 } });
