import { Link, type Href } from 'expo-router';
import { cloneElement, type ComponentProps, type ReactElement } from 'react';
import type { GestureResponderEvent, Pressable } from 'react-native';

type PressProps = ComponentProps<typeof Pressable>;

interface Before {
  /** Runs before the link is followed here, not when it opens a new tab. Its `preventDefault` stops the link. */
  onFollow: (event: GestureResponderEvent) => void;
  /** One Pressable, or a component that hands its props to one. */
  children: ReactElement<PressProps>;
}

/**
 * A link around a Pressable that does something first, such as closing a menu. Do not use onPress on the Link for that:
 * on the web it replaces the Link's own handler, and every click loads the whole site again.
 */
export function FollowLink({
  href,
  replace,
  label,
  ...before
}: Before & { href: Href; replace?: boolean; label?: string }) {
  return (
    <Link href={href} replace={replace} aria-label={label} asChild>
      <Inner {...before} />
    </Link>
  );
}

/** Whether the browser opens the link in a new tab or window, so that this page stays as it is. */
function opensElsewhere(event: GestureResponderEvent) {
  const { ctrlKey, metaKey, shiftKey, altKey } = event as unknown as Partial<MouseEvent>;
  return Boolean(ctrlKey || metaKey || shiftKey || altKey);
}

/** Link gives its props, with its own onPress, to its direct child. */
function Inner({ onFollow, children, onPress, ...link }: Before & Omit<PressProps, 'children'>) {
  return cloneElement(children, {
    ...link,
    ...children.props,
    onPress: (event: GestureResponderEvent) => {
      if (!opensElsewhere(event)) onFollow(event);
      onPress?.(event);
    },
  });
}
