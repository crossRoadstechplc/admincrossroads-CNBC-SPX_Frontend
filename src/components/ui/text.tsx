import { StyleSheet, Text, type TextProps } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

type Variant = keyof typeof styles;

export interface AppTextProps extends TextProps {
  variant?: Variant;
  color?: string;
  /** Marks the text as a heading of this level for screen readers. */
  level?: 1 | 2 | 3;
}

export function AppText({ variant = 'body', color, level, style, ...rest }: AppTextProps) {
  const heading = level ? { role: 'heading' as const, 'aria-level': level } : null;
  return <Text {...heading} {...rest} style={[styles[variant], color ? { color } : null, style]} />;
}

const styles = StyleSheet.create({
  title: { fontFamily: Fonts.bold, fontSize: 36, lineHeight: 41, letterSpacing: -1.1, color: Colors.text },
  titleSmall: { fontFamily: Fonts.bold, fontSize: 26, lineHeight: 31, letterSpacing: -0.7, color: Colors.text },
  heading: { fontFamily: Fonts.bold, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: Colors.primary },
  headline: { fontFamily: Fonts.bold, fontSize: 18, lineHeight: 23, letterSpacing: -0.35, color: Colors.text },
  headlineSmall: { fontFamily: Fonts.bold, fontSize: 15, lineHeight: 20, letterSpacing: -0.2, color: Colors.text },
  body: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 26, color: Colors.text },
  lead: { fontFamily: Fonts.regular, fontSize: 18, lineHeight: 26, color: Colors.muted },
  small: { fontFamily: Fonts.regular, fontSize: 14, lineHeight: 20, color: Colors.muted },
  meta: { fontFamily: Fonts.regular, fontSize: 12, lineHeight: 16, color: Colors.muted },
  /** Numbers line up under each other. */
  number: { fontFamily: Fonts.bold, fontSize: 22, lineHeight: 28, letterSpacing: -0.5, color: Colors.text, fontVariant: ['tabular-nums'] },
  numberLarge: { fontFamily: Fonts.bold, fontSize: 44, lineHeight: 50, letterSpacing: -1.6, color: Colors.text, fontVariant: ['tabular-nums'] },
  /** Small line above a headline, such as its topic. */
  kicker: { fontFamily: Fonts.bold, fontSize: 12, lineHeight: 16, letterSpacing: 0.2, color: Colors.link },
  label: { fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 20, color: Colors.text },
});
