import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Colors, Layout } from '@/constants/theme';
import type { HomeOutlet, MarketGroup, PricedItem } from '@/lib/types';

import { Icon } from './ui/icon';
import { AppText } from './ui/text';

/** The group's items with the prices of one bank. */
const itemsOf = ({ sourceId, sourceName, sourceUrl, prices }: HomeOutlet, items: PricedItem[]): PricedItem[] =>
  prices.flatMap(({ itemId, value, selling, asOf, sourceUrl: ownUrl }) => {
    const item = items.find(({ id }) => id === itemId);
    return item ? [{ ...item, price: { sourceId, sourceName, sourceUrl: ownUrl ?? sourceUrl, value, selling, changePercent: null, asOf } }] : [];
  });

/** The banks of the group, each with its rates. Empty on a server from before the banks, and when none has a fresh price. */
export const banksOf = ({ outlets, items }: MarketGroup) =>
  (outlets ?? []).map((outlet) => ({ outlet, items: itemsOf(outlet, items) })).filter((bank) => bank.items.length > 0);

export type Banks = ReturnType<typeof banksOf>;

/** What stands for a bank in the address. */
export const bankKey = ({ outlet }: Banks[number]) => outlet.sourceId;

const tabId = (index: number) => `bank-tab-${index}`;
const paneId = (index: number) => `bank-pane-${index}`;
/** Ties a table to its tab. */
export const paneProps = (index: number) => ({ role: 'tabpanel', id: paneId(index), 'aria-labelledby': tabId(index) }) as const;

/** A tab for each bank in one line, which moves sideways when there are more than fit. */
export function BankTabs({ banks, chosen, onChoose }: { banks: Banks; chosen: number; onChoose: (index: number) => void }) {
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const tabs = useRef<(ComponentRef<typeof Pressable> | null)[]>([]);
  const places = useRef<{ x: number; width: number }[]>([]);
  const [room, setRoom] = useState(0);
  const [length, setLength] = useState(0);
  const [x, setX] = useState(0);
  const most = length - room;

  function reveal(index: number, animated: boolean) {
    const place = places.current[index];
    if (place) scroller.current?.scrollTo({ x: Math.max(0, Math.min(most, place.x - (room - place.width) / 2)), animated });
  }

  function choose(index: number) {
    onChoose(index);
    reveal(index, true);
  }

  // A link can start with a bank that is out of sight. The sizes come one by one, and change again with the font or the window.
  const [placed, setPlaced] = useState('');
  const sizes = `${room} ${length} ${placed}`;
  const sizesSeen = useRef('');
  useEffect(() => {
    if (sizesSeen.current === sizes || !room || !length) return;
    sizesSeen.current = sizes;
    reveal(chosen, false);
  });

  function step(to: 1 | -1) {
    scroller.current?.scrollTo({ x: Math.max(0, Math.min(most, x + to * room * 0.7)), animated: true });
  }

  const keys = {
    onKeyDown: (event: { key: string; preventDefault(): void }) => {
      const last = banks.length - 1;
      const to = {
        ArrowRight: chosen === last ? 0 : chosen + 1,
        ArrowLeft: chosen === 0 ? last : chosen - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (to === undefined) return;
      event.preventDefault();
      tabs.current[to]?.focus();
      choose(to);
    },
  } as object;

  return (
    <View style={styles.bar}>
      <ScrollView
        ref={scroller}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={32}
        onLayout={(event) => setRoom(event.nativeEvent.layout.width)}
        onContentSizeChange={setLength}
        onScroll={(event) => setX(event.nativeEvent.contentOffset.x)}>
        <View role="tablist" aria-label="Banks" {...keys} style={styles.tabs}>
          {banks.map(({ outlet: { name } }, index) => (
            <Pressable
              key={index}
              ref={(tab) => {
                tabs.current[index] = tab;
              }}
              role="tab"
              id={tabId(index)}
              aria-label={name}
              aria-selected={index === chosen}
              aria-controls={paneId(index)}
              tabIndex={index === chosen ? 0 : -1}
              onLayout={(event) => {
                places.current[index] = event.nativeEvent.layout;
                if (index === chosen) setPlaced(`${event.nativeEvent.layout.x} ${event.nativeEvent.layout.width}`);
              }}
              onPress={() => choose(index)}
              style={(state) => [styles.tab, (state as { hovered?: boolean }).hovered && styles.tabOver, index === chosen && styles.tabOn]}>
              <AppText variant="label" numberOfLines={1} color={index === chosen ? Colors.primary : Colors.muted}>
                {name}
              </AppText>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {x > 2 && <More left onPress={() => step(-1)} />}
      {most - x > 2 && <More onPress={() => step(1)} />}
    </View>
  );
}

/** Shows that there are more banks. Keyboards and screen readers reach all of them without it. */
function More({ left, onPress }: { left?: boolean; onPress: () => void }) {
  return (
    <Pressable aria-hidden tabIndex={-1} onPress={onPress} style={[styles.more, left ? styles.moreLeft : styles.moreRight]}>
      <Icon name="arrow" size={16} color={Colors.primary} flipped={left} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { borderBottomWidth: 1, borderBottomColor: Colors.border },
  tabs: { flexDirection: 'row', paddingHorizontal: 8 },
  tab: {
    minHeight: Layout.touch,
    maxWidth: 230,
    justifyContent: 'center',
    paddingHorizontal: 11,
    paddingTop: 3,
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabOver: { backgroundColor: Colors.surface },
  tabOn: { borderBottomColor: Colors.accent },
  more: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
    borderColor: Colors.border,
  },
  moreLeft: { left: 0, borderRightWidth: 1 },
  moreRight: { right: 0, borderLeftWidth: 1 },
});
