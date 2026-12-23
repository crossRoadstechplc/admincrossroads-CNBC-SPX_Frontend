import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Switch, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { AppText } from '@/components/ui/text';
import { Colors, Fonts, Layout, Radius, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';
import type { Visibility } from '@/lib/types';

/** A short word about an item, such as "Private". */
export function Tag({ tone = 'quiet', children }: { tone?: 'quiet' | 'good' | 'sample' | 'warning'; children: ReactNode }) {
  return (
    <View style={[styles.tag, styles[tone]]}>
      <AppText
        variant="meta"
        color={tone === 'good' ? Colors.onPrimary : tone === 'warning' ? Colors.destructiveStrong : Colors.primary}
        style={styles.tagText}>
        {children}
      </AppText>
    </View>
  );
}

export function ItemTags({ visibility, isSample }: { visibility?: Visibility; isSample?: boolean }) {
  return (
    <>
      {visibility && <Tag tone={visibility === 'public' ? 'good' : 'quiet'}>{visibility === 'public' ? 'Public' : 'Private'}</Tag>}
      {isSample && <Tag tone="sample">Sample</Tag>}
    </>
  );
}

/** A switch with its meaning beside it. */
export function Toggle({
  label,
  hint,
  name,
  value,
  onChange,
  disabled,
}: {
  label: string;
  hint?: string;
  /** For screen readers where several switches share a label. */
  name?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) {
  // Web-only prop of React Native Web: the thumb colour while on.
  const webOnly = { activeThumbColor: Colors.background };
  return (
    <View style={styles.toggle}>
      <Switch
        {...webOnly}
        aria-label={name ? `${label}: ${name}` : label}
        value={value}
        disabled={disabled}
        onValueChange={onChange}
        trackColor={{ false: Colors.inputBorder, true: Colors.primary }}
        thumbColor={Colors.background}
      />
      <View style={styles.toggleText}>
        <AppText variant="label">{label}</AppText>
        {hint && <AppText variant="small">{hint}</AppText>}
      </View>
    </View>
  );
}

/**
 * Up and down for one row. At either end the button stays focusable but does nothing, so that somebody moving a row
 * with the keyboard does not lose their place.
 */
export function MoveButtons({
  name,
  index,
  count,
  first = 0,
  disabled,
  onMove,
}: {
  name: string;
  index: number;
  count: number;
  /** The highest place a row may take. */
  first?: number;
  disabled?: boolean;
  onMove: (from: number, to: number) => void;
}) {
  const desktop = useBreakpoint() === 'desktop';
  const button = (up: boolean) => {
    const to = up ? index - 1 : index + 1;
    const off = disabled || to < first || to >= count;
    return (
      <Pressable
        role="button"
        aria-label={`Move ${up ? 'up' : 'down'}: ${name}`}
        aria-disabled={off || undefined}
        onPress={() => {
          if (!off) onMove(index, to);
        }}
        style={(state) => [
          styles.move,
          !desktop && styles.moveLarge,
          !off && (state.pressed || (state as { hovered?: boolean }).hovered) && styles.moveOn,
          off && styles.moveOff,
        ]}>
        <Icon name="chevron" color={Colors.primary} flipped={up} />
      </Pressable>
    );
  };
  return (
    <View style={styles.moves}>
      {button(true)}
      {button(false)}
    </View>
  );
}

/** What just happened, read out by screen readers and shown until the next change. */
export function Saved({ children }: { children?: ReactNode }) {
  return (
    <View aria-live="polite" style={!children && styles.silent}>
      {children ? (
        <View style={styles.saved}>
          <AppText variant="small" color={Colors.text}>
            {children}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

/** Fields next to each other where there is room, below each other where there is not. */
export function Columns({ children }: { children: ReactNode }) {
  return <View style={styles.columns}>{children}</View>;
}
export function Column({ wide, children }: { wide?: boolean; children: ReactNode }) {
  return <View style={[styles.column, wide && styles.columnWide]}>{children}</View>;
}

const styles = StyleSheet.create({
  tag: { paddingHorizontal: 6, paddingVertical: 1, borderRadius: Radius, borderWidth: 1, borderColor: 'transparent', alignSelf: 'flex-start' },
  tagText: { fontFamily: Fonts.semibold },
  quiet: { backgroundColor: Colors.background, borderColor: Colors.inputBorder },
  good: { backgroundColor: Colors.primary },
  sample: { backgroundColor: Colors.accent },
  warning: { backgroundColor: Colors.destructiveSurface, borderColor: Colors.destructiveStrong },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: Layout.touch },
  toggleText: { flexShrink: 1 },
  moves: { flexDirection: 'row', gap: Spacing.xs },
  move: {
    width: 36,
    height: 36,
    borderWidth: 1,
    borderColor: Colors.inputBorder,
    borderRadius: Radius,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  moveLarge: { width: Layout.touch, height: Layout.touch },
  moveOn: { backgroundColor: Colors.surface },
  moveOff: { opacity: 0.35 },
  // Stays in the page for screen readers, without the gap an empty row would leave.
  silent: { position: 'absolute' },
  saved: {
    borderLeftWidth: 4,
    borderLeftColor: Colors.accent,
    backgroundColor: Colors.surface,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  columns: { flexDirection: 'row', flexWrap: 'wrap', columnGap: Spacing.md, rowGap: Spacing.md },
  column: { flexGrow: 1, flexShrink: 1, flexBasis: 220, minWidth: 0 },
  columnWide: { flexGrow: 2, flexBasis: 320 },
});
