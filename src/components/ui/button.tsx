import { Link, type Href } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, type PressableProps } from 'react-native';

import { Colors, Layout, Radius, Spacing } from '@/constants/theme';
import { useBreakpoint } from '@/hooks/use-breakpoint';

import { AppText } from './text';

/** `accent` and `outline` are for navy backgrounds. */
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'accent' | 'outline';

interface ButtonProps extends Omit<PressableProps, 'children' | 'style'> {
  label: string;
  variant?: Variant;
  loading?: boolean;
  icon?: ReactNode;
  /** Shorter on desktop. Phones and tablets keep the full touch height. */
  compact?: boolean;
  /** Announced as an on/off button when set. */
  pressed?: boolean;
  /** Used by Link. */
  ref?: ComponentProps<typeof Pressable>['ref'];
}

export function Button({
  label,
  variant = 'primary',
  loading = false,
  icon,
  compact,
  pressed,
  disabled,
  ...rest
}: ButtonProps) {
  const desktop = useBreakpoint() === 'desktop';
  const off = disabled || loading;
  const color =
    variant === 'primary' || variant === 'danger' || variant === 'outline' ? Colors.onPrimary : Colors.primary;
  // aria-pressed is web only and missing from React Native's types.
  const toggle = pressed === undefined ? null : { 'aria-pressed': pressed, 'aria-selected': pressed };
  return (
    <Pressable
      role="button"
      {...rest}
      {...toggle}
      aria-disabled={off || undefined}
      aria-busy={loading || undefined}
      disabled={off}
      style={(state) => [
        styles.base,
        compact && styles.compact,
        compact && desktop && styles.short,
        styles[variant],
        (state.pressed || (state as { hovered?: boolean }).hovered) && !off && hover[variant],
        off && styles.off,
      ]}>
      {loading ? <ActivityIndicator size="small" color={color} /> : icon}
      <AppText variant="label" color={color} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function LinkButton({
  href,
  replace,
  dismissTo,
  ...rest
}: Omit<ButtonProps, 'onPress'> & {
  href: Href;
  replace?: boolean;
  /** Goes back to the page if it is still open underneath, so the current one closes. */
  dismissTo?: boolean;
}) {
  return (
    <Link href={href} replace={replace} dismissTo={dismissTo} asChild>
      <Button {...rest} role="link" />
    </Link>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: Layout.touch,
    paddingHorizontal: Spacing.md,
    borderRadius: Radius,
    borderWidth: 1,
    borderColor: 'transparent',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
  },
  compact: { paddingHorizontal: 12 },
  short: { minHeight: 36 },
  primary: { backgroundColor: Colors.primary },
  danger: { backgroundColor: Colors.destructiveStrong },
  secondary: { backgroundColor: Colors.background, borderColor: Colors.inputBorder },
  ghost: { backgroundColor: 'transparent' },
  accent: { backgroundColor: Colors.accent },
  outline: { backgroundColor: 'transparent', borderColor: Colors.mutedOnPrimary },
  off: { opacity: 0.55 },
});

const hover = StyleSheet.create({
  primary: { backgroundColor: Colors.primaryPressed },
  danger: { opacity: 0.9 },
  secondary: { backgroundColor: Colors.surface },
  ghost: { backgroundColor: Colors.surface },
  accent: { backgroundColor: Colors.onPrimary },
  outline: { backgroundColor: Colors.primaryPressed },
});
