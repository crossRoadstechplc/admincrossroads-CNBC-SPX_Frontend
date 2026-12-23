import { Link, type Href } from 'expo-router';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, type StyleProp, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';

interface Look {
  look?: StyleProp<ViewStyle>;
  hoverLook?: StyleProp<ViewStyle>;
  onNavy?: boolean;
  /** Gets the colour for the headline, which changes while hovered. */
  render: (headlineColor: string, hovered: boolean) => ReactNode;
}

/** A block that is one link, such as a story card. */
export function HoverLink({ href, label, ...look }: Look & { href: Href; label?: string }) {
  return (
    <Link href={href} aria-label={label} asChild>
      <Inner {...look} />
    </Link>
  );
}

/** Link takes over the style and children of its direct child, so these go by other names. */
function Inner({ look, hoverLook, onNavy, render, ...rest }: Look & ComponentProps<typeof Pressable>) {
  const idle = onNavy ? Colors.onPrimary : Colors.text;
  const active = onNavy ? Colors.accent : Colors.link;
  const isActive = (state: { pressed: boolean }) => state.pressed || Boolean((state as { hovered?: boolean }).hovered);
  return (
    <Pressable {...rest} style={(state) => [look, isActive(state) && hoverLook]}>
      {(state) => render(isActive(state) ? active : idle, isActive(state))}
    </Pressable>
  );
}
