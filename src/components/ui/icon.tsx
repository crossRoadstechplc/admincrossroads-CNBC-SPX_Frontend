import { SymbolView, type SymbolViewProps } from 'expo-symbols';

import type { IconProps } from './icon-types';

const NAMES: Record<IconProps['name'], SymbolViewProps['name']> = {
  heart: { ios: 'heart', android: 'favorite', web: 'favorite' },
  'heart-filled': { ios: 'heart.fill', android: 'favorite', web: 'favorite' },
  share: { ios: 'square.and.arrow.up', android: 'share', web: 'share' },
  eye: { ios: 'eye', android: 'visibility', web: 'visibility' },
  play: { ios: 'play.fill', android: 'play_arrow', web: 'play_arrow' },
  pause: { ios: 'pause.fill', android: 'pause', web: 'pause' },
  sound: { ios: 'speaker.wave.2.fill', android: 'volume_up', web: 'volume_up' },
  muted: { ios: 'speaker.slash.fill', android: 'volume_off', web: 'volume_off' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  menu: { ios: 'line.3.horizontal', android: 'menu', web: 'menu' },
  close: { ios: 'xmark', android: 'close', web: 'close' },
  read: { ios: 'doc.text', android: 'article', web: 'article' },
  learn: { ios: 'lightbulb', android: 'lightbulb', web: 'lightbulb' },
  arrow: { ios: 'arrow.right', android: 'arrow_forward', web: 'arrow_forward' },
  chevron: { ios: 'chevron.down', android: 'keyboard_arrow_down', web: 'keyboard_arrow_down' },
};

export function Icon({ name, size = 18, color, flipped }: IconProps) {
  return (
    <SymbolView
      name={NAMES[name]}
      size={size}
      tintColor={color}
      style={flipped ? { transform: [{ rotate: '180deg' }] } : undefined}
    />
  );
}
