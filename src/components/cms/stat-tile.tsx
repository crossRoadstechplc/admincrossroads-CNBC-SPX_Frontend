import { Link, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { LinkButton } from '@/components/ui/button';
import { AppText } from '@/components/ui/text';
import { Colors, Radius, Spacing } from '@/constants/theme';

interface TileProps {
  label: string;
  value: number;
  note: string;
  /** Marks the number as something to look at. */
  urgent?: boolean;
}

/** One count, which opens the page it is about. */
export function StatTile({ href, ...rest }: TileProps & { href: Href }) {
  return (
    <Link href={href} asChild>
      <Tile {...rest} />
    </Link>
  );
}

/** Link drops style functions given to its direct child, so the hover style lives one level down. */
function Tile({ label, value, note, urgent, ...rest }: TileProps & ComponentProps<typeof Pressable>) {
  return (
    <Pressable
      {...rest}
      aria-label={`${label}: ${value}, ${note}`}
      style={(state) => [
        styles.tile,
        urgent && styles.urgent,
        (state.pressed || (state as { hovered?: boolean }).hovered) && styles.over,
      ]}>
      <AppText variant="label" color={Colors.muted}>
        {label}
      </AppText>
      <AppText variant="titleSmall" color={urgent ? Colors.destructiveStrong : Colors.primary}>
        {value.toLocaleString('en-GB')}
      </AppText>
      <AppText variant="meta">{note}</AppText>
    </Pressable>
  );
}

/** Something to do, with a way to get there. */
export function TaskRow({ text, href, action }: { text: string; href: Href; action: string }) {
  return (
    <View style={styles.task}>
      <AppText variant="small" color={Colors.text} style={styles.taskText}>
        {text}
      </AppText>
      <LinkButton href={href} label={action} variant="secondary" compact />
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    flexGrow: 1,
    flexBasis: 150,
    padding: Spacing.md,
    gap: 2,
    borderWidth: 1,
    borderColor: Colors.border,
    borderTopWidth: 4,
    borderTopColor: Colors.primary,
    borderRadius: Radius,
  },
  urgent: { borderTopColor: Colors.destructiveStrong },
  over: { backgroundColor: Colors.surface },
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
    paddingVertical: 10,
  },
  taskText: { flex: 1 },
});
