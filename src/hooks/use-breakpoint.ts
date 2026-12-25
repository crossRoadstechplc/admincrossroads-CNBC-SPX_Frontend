import { createContext, use, useSyncExternalStore } from 'react';
import { Dimensions } from 'react-native';

import { Breakpoints } from '@/constants/theme';

export type Breakpoint = 'phone' | 'tablet' | 'desktop';

function current(): Breakpoint {
  const { width } = Dimensions.get('window');
  if (width >= Breakpoints.desktop) return 'desktop';
  return width >= Breakpoints.tablet ? 'tablet' : 'phone';
}

function subscribe(onChange: () => void) {
  const subscription = Dimensions.addEventListener('change', onChange);
  return () => subscription.remove();
}

const Wide = createContext(false);
/** The server's guess that the page is being read on a computer. */
export const AssumeWide = Wide.Provider;

/** The server cannot know the screen width, so it draws the phone layout or its guess, and the browser corrects it. */
export function useBreakpoint(): Breakpoint {
  const wide = use(Wide);
  return useSyncExternalStore(subscribe, current, () => (wide ? 'desktop' : 'phone'));
}

const isShort = () => Dimensions.get('window').height < Breakpoints.short;

/** True when the window is too low for parts that stay in view while the rest scrolls. */
export function useShortWindow(): boolean {
  return useSyncExternalStore(subscribe, isShort, () => false);
}
