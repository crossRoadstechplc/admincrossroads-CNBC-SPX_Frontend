import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { AppText } from '@/components/ui/text';
import { Colors, Layout, Spacing } from '@/constants/theme';
import { useRemembered } from '@/hooks/use-remembered';

/**
 * A part that opens and closes with one button, and is remembered by `name`. What is inside stays mounted while closed,
 * so it keeps loading and loses nothing, but cannot be seen or focused. While `alwaysOpen`, leave the button out.
 */
export function useFold(name: string, initially: boolean, alwaysOpen = false) {
  const [stored, setStored] = useRemembered(name, initially);
  const open = alwaysOpen || stored;
  const id = `fold-${name}`;
  return {
    open,
    button: {
      role: 'button',
      'aria-expanded': open,
      'aria-controls': id,
      onPress: () => setStored(!open),
    } as const,
    body: { nativeID: id, style: open ? null : styles.closed },
  };
}

/** Panels that belong together, as one block. */
export function PanelGroup({ children }: { children: ReactNode }) {
  return <View>{children}</View>;
}

/** Settings, a status or a form on an admin page that folds into one line. */
export function Panel({
  name,
  title,
  status,
  problem,
  initiallyOpen = false,
  children,
}: {
  /** For remembering whether it is open. */
  name: string;
  title: string;
  /** A few words that say how things are, also while closed. */
  status?: string;
  /** The status is about something that went wrong. */
  problem?: boolean;
  /** Until this browser remembers something else. */
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const { open, button, body } = useFold(name, initiallyOpen);
  const [over, setOver] = useState(false);
  return (
    <View style={styles.panel}>
      <View role="heading" aria-level={2}>
        <Pressable
          {...button}
          onHoverIn={() => setOver(true)}
          onHoverOut={() => setOver(false)}
          style={[styles.head, over && styles.over]}>
          <View style={styles.words}>
            <AppText variant="headlineSmall">{title}</AppText>
            {status && (
              <AppText
                variant={problem ? 'label' : 'small'}
                color={problem ? Colors.destructiveStrong : undefined}
                style={styles.status}>
                {status}
              </AppText>
            )}
          </View>
          <Icon name="chevron" color={Colors.primary} flipped={open} />
        </Pressable>
      </View>
      <View nativeID={body.nativeID} role="group" aria-label={title} style={[styles.body, body.style]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  closed: { display: 'none' },
  // The borders of neighbours fall on each other.
  panel: { borderWidth: 1, borderColor: Colors.border, marginTop: -1 },
  head: {
    minHeight: Layout.touch,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: Spacing.md,
    paddingVertical: 10,
    backgroundColor: Colors.surface,
  },
  over: { backgroundColor: Colors.border },
  words: { flex: 1, minWidth: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.md, rowGap: 2 },
  status: { flexShrink: 1 },
  body: { gap: Spacing.sm, padding: Spacing.md },
});
