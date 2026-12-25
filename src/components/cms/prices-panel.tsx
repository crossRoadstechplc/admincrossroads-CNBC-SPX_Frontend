import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { errorMessage } from '@/hooks/errors';
import { plural } from '@/hooks/format';
import { api } from '@/lib/api';

import { Saved, Toggle } from './bits';
import { formatDateTime, formatNotBefore } from './formats';
import { ofKind, PRICE_WORDS } from './price-rules';
import type { PricePartProps } from './price-types';

/** While a round is going on, its state is asked for this often. */
const LOOK_AGAIN = 4_000;
/** How often it is checked whether the AI's limit has passed. */
const TICK = 10_000;

/** Reading the outlets: by itself, or now. */
export function PricesPanel({ kind, data, work, refresh }: PricePartProps) {
  const focused = useIsFocused();
  const [wanted, setWanted] = useState<boolean | null>(null);
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const { running, automatic, lastRunAt, problem, aiAvailable, aiReadyAt } = data;
  const aiReady = formatNotBefore(aiReadyAt, now);
  // Said in the notice about the limit instead.
  const wrong = aiReady && problem?.includes('429') ? null : problem;
  const canRead = ofKind(data.sources, kind).some((source) => source.enabled);
  const on = wanted ?? automatic;
  const held = data.items.reduce((sum, item) => sum + item.held.length, 0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), TICK);
    return () => clearInterval(timer);
  }, []);

  // Stops when the round is over, and when this page is left.
  useEffect(() => {
    if (!running || !focused) return;
    const timer = setInterval(() => void refresh(), LOOK_AGAIN);
    return () => clearInterval(timer);
  }, [running, focused, refresh]);

  // Says how a round ended that was going on while this page was open.
  const watching = useRef(false);
  useEffect(() => {
    if (running) {
      watching.current = true;
    } else if (watching.current) {
      watching.current = false;
      setDone(`Finished. ${held ? `${plural(held, 'price')} ${held === 1 ? 'waits' : 'wait'} for you to check.` : 'No price waits for you.'}`);
    }
  }, [running, held, data]);

  async function turn(next: boolean) {
    // Not disabled meanwhile: that would take the keyboard focus away.
    if (wanted !== null) return;
    setWanted(next);
    setFailed(null);
    setDone(null);
    try {
      await work(() => api.adminSetPrices({ automatic: next }));
      setDone(next ? 'Automatic reading is on.' : 'Automatic reading is off.');
    } catch (e) {
      setFailed(errorMessage(e));
    }
    setWanted(null);
  }

  async function run() {
    setStarting(true);
    setFailed(null);
    setDone(null);
    try {
      await work(async () => {
        await api.adminRunPrices(kind);
        // Also when the round is over before it could be seen.
        watching.current = true;
      });
    } catch (e) {
      setFailed(errorMessage(e));
      // Somebody else may have started one.
      void refresh();
    }
    setStarting(false);
  }

  const { many } = PRICE_WORDS[kind];
  return (
    <View role="region" aria-label="Reading the outlets" style={styles.panel}>
      <View style={styles.row}>
        <View style={styles.switch}>
          <Toggle
            label="Read prices automatically"
            hint={wanted === null ? 'Once a day after 9:00 in Addis Ababa, shares after 17:00' : wanted ? 'Switching on' : 'Switching off'}
            value={on}
            onChange={(next) => void turn(next)}
          />
        </View>
        <Button
          label={running ? 'Reading the outlets' : 'Get prices now'}
          aria-label={running ? 'Reading the outlets' : `Get prices now: ${many}`}
          loading={starting || running}
          disabled={!canRead}
          onPress={() => void run()}
        />
      </View>
      {!canRead && <AppText variant="small">To get prices here, first add an outlet below or switch one on.</AppText>}
      <AppText variant="small">Last read: {lastRunAt ? formatDateTime(lastRunAt) : 'Never'}</AppText>
      {!aiAvailable ? (
        <AppText variant="small">The server has no AI key, so only outlets with a plain table of prices can be read.</AppText>
      ) : aiReady ? (
        <Notice>
          The AI’s free requests, which the news drafts use too, are used up for now. They are available again after {aiReady.time}{' '}
          {aiReady.day}, Addis Ababa time. Outlets with a plain table can still be read.
        </Notice>
      ) : (
        <AppText variant="small">
          The AI helps only where a page has no plain table. Its free requests are shared with the news drafts. They are available now.
        </AppText>
      )}
      {failed ? <Notice tone="error">{failed}</Notice> : wrong && !running && <Notice tone="error">{wrong}</Notice>}
      <Saved>{running ? 'Reading the outlets. This can take a few minutes, and you may leave this page.' : done}</Saved>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 24, rowGap: 8 },
  switch: { flexGrow: 1, flexShrink: 1, flexBasis: 260 },
});
