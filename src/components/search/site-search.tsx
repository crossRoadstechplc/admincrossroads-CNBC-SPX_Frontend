import { useEffect, useRef, useState, type ComponentType } from 'react';
import { Platform } from 'react-native';

import { Dialog } from '../ui/dialog';
import type { Go } from './search-hit';
import type { SearchPanelProps } from './search-panel';

/** Loaded when it is first needed, so that the search does not slow the first page down. */
const load = () => Promise.resolve().then(() => import('./search-panel'));

const focused = () => (Platform.OS === 'web' ? (document.activeElement as HTMLElement | null) : null);

function isTyping(target: EventTarget | null) {
  const element = target as Partial<HTMLElement> | null;
  return Boolean(element?.isContentEditable || element?.closest?.('input, textarea, select'));
}

/** The search over the page: whether it is open, and what opens and closes it. */
export function useSiteSearch(pathname: string) {
  /** The page it was opened on, so that going to another page closes it. */
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [Panel, setPanel] = useState<ComponentType<SearchPanelProps> | null>(null);
  const [failed, setFailed] = useState(false);
  const [initial, setInitial] = useState('');
  const words = useRef({ on: '', text: '' });
  const back = useRef<HTMLElement | null>(null);
  const open = openOn === pathname;

  /** Before the click, so that the panel is there at once. */
  const prepare = () => {
    if (!Panel) load().then((module) => setPanel(() => module.SearchPanel), () => {});
  };

  const show = () => {
    back.current = focused();
    setInitial(words.current.on === pathname ? words.current.text : '');
    setFailed(false);
    setOpenOn(pathname);
    if (!Panel) load().then((module) => setPanel(() => module.SearchPanel), () => setFailed(true));
  };

  const close = () => {
    if (!open) return;
    setOpenOn(null);
    // Once the panel is gone, because it keeps the focus inside while it is there.
    setTimeout(() => {
      if (back.current?.isConnected) back.current.focus();
    });
  };

  const keep = (text: string) => {
    words.current = { on: pathname, text };
  };

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
      if (isTyping(event.target) || document.querySelector('[aria-modal=true]')) return;
      event.preventDefault();
      show();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  });

  return { open, prepare, show, close, keep, initial, Panel, failed };
}

export function SiteSearch({ search, go }: { search: ReturnType<typeof useSiteSearch>; go: Go }) {
  const { open, Panel, failed, initial, show, close, keep } = search;
  if (!open) return null;
  if (Panel) return <Panel go={go} initial={initial} onText={keep} onClose={close} />;
  return (
    <Dialog open={failed} title="The search could not be opened" message="Check your connection and try again." confirmLabel="Try again" onConfirm={show} onClose={close} />
  );
}
