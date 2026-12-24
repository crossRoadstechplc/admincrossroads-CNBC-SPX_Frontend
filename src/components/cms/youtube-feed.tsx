import { Link } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { plural } from '@/hooks/format';
import { api } from '@/lib/api';
import { ApiError, type YouTubeFeedStatus } from '@/lib/types';

import { Saved, Toggle } from './bits';
import { formatDateTime, formatRecent } from './formats';
import { Panel } from './panel';
import { useAdminData } from './use-admin-data';

/** `feed` is null on an older server, which does not know this address yet. */
const load = async (): Promise<{ feed: YouTubeFeedStatus | null }> => {
  try {
    return { feed: await api.adminGetYouTubeFeed() };
  } catch (error) {
    if (error instanceof ApiError && error.code === 'not_found') return { feed: null };
    throw error;
  }
};

/** Turning it on starts a check on the server. Its result is looked up twice, after this many milliseconds. */
const LOOK_AGAIN = [5_000, 20_000];

function describe({ available, enabled, visibility }: YouTubeFeedStatus): string {
  if (!available) return 'Not available on this server.';
  if (!enabled) return 'New videos are not added. Videos already here stay as they are.';
  const start = 'New videos from the CNBC Africa - SPX channel are added';
  return visibility === 'public'
    ? `${start} and published straight away.`
    : `${start} here as private. Check each one, add the synopsis and transcript, and publish it.`;
}

/** The switch for adding new videos of the YouTube channel by themselves, and a way to look for them now. */
export function YouTubeFeed({ onChecked }: { onChecked: () => void }) {
  const { data, error, setData, refresh, retry } = useAdminData(load, { onFocus: true });
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  /** The position the switch was just put in, until the server has answered. */
  const [wanted, setWanted] = useState<boolean | null>(null);
  const saving = useRef(false);
  /** Counts uses of the switch, so that the answer to a check from before cannot put it back. */
  const switched = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const stopLooking = () => timers.current.forEach(clearTimeout);
  useEffect(() => stopLooking, []);

  async function turn(on: boolean) {
    // Not disabled meanwhile: that would take the keyboard focus away.
    if (saving.current) return;
    saving.current = true;
    switched.current++;
    stopLooking();
    setWanted(on);
    setFailed(null);
    setDone(null);
    try {
      const feed = await api.adminSetYouTubeFeed(on);
      setData(() => ({ feed }));
      if (feed.enabled) {
        setDone('Switched on. The channel is being checked now.');
        timers.current = LOOK_AGAIN.map((delay, index) =>
          setTimeout(() => {
            void refresh();
            onChecked();
            if (index === LOOK_AGAIN.length - 1) setDone(null);
          }, delay),
        );
      }
    } catch (e) {
      setFailed(errorMessage(e));
    }
    switched.current++;
    saving.current = false;
    setWanted(null);
  }

  async function check(before: YouTubeFeedStatus) {
    const turns = switched.current;
    stopLooking();
    setChecking(true);
    setFailed(null);
    setDone(null);
    try {
      const feed = await api.adminCheckYouTubeFeed();
      onChecked();
      if (turns !== switched.current) {
        void refresh();
        setChecking(false);
        return;
      }
      setData(() => ({ feed }));
      const known = new Set(before.added.map(({ id }) => id));
      const fresh = feed.added.filter(({ id }) => !known.has(id)).length;
      if (!feed.problem) setDone(fresh ? `Checked. ${plural(fresh, 'new video')} added.` : 'Checked. There are no new videos.');
    } catch (e) {
      setFailed(errorMessage(e));
    }
    setChecking(false);
  }

  const feed = data?.feed;
  const on = Boolean(feed?.available && feed.enabled);
  const position = wanted ?? on;
  if (data && !feed) return null;
  const wrong = failed
    ? 'Last action failed'
    : on && feed?.problem
      ? 'Last check failed'
      : error && !feed
        ? 'Could not be loaded'
        : null;
  const status = !feed
    ? 'Loading'
    : !feed.available
      ? 'Not available on this server'
      : !on
        ? 'Off'
        : feed.lastCheckedAt
          ? `On, last check ${formatRecent(feed.lastCheckedAt)}`
          : 'On, not checked yet';
  return (
    <Panel name="youtube-feed" title="New videos from YouTube" status={wrong ?? status} problem={Boolean(wrong)}>
      <View style={styles.row}>
        <View style={styles.text}>
          <AppText variant="small">{feed ? describe(feed) : error ? 'Not known right now.' : 'Loading the last check.'}</AppText>
          {feed && on && (
            <AppText variant="small">Last check: {feed.lastCheckedAt ? formatDateTime(feed.lastCheckedAt) : 'Never'}</AppText>
          )}
        </View>
        {error && !feed ? (
          <Button label="Try again" variant="secondary" compact onPress={retry} />
        ) : (
          feed && on && (
            <Button
              label="Check now"
              variant="secondary"
              compact
              aria-label="Check now for new videos from YouTube"
              loading={checking}
              onPress={() => void check(feed)}
            />
          )
        )}
      </View>
      {feed?.available && (
        <Toggle
          label="Add new videos automatically"
          hint={wanted === null ? (on ? 'On' : 'Off') : wanted ? 'Switching on' : 'Switching off'}
          value={position}
          onChange={(next) => void turn(next)}
        />
      )}
      {error && !feed && <Notice tone="error">The last check could not be loaded. {error}</Notice>}
      {failed && <Notice tone="error">{failed}</Notice>}
      {feed && on && feed.problem && !failed && (
        <Notice tone="error">{feed.problem} The next check is automatic, within about 30 minutes.</Notice>
      )}
      <Saved>{done}</Saved>
      {feed && feed.added.length > 0 && (
        <View>
          <AppText variant="label">Added recently</AppText>
          <View role="list">
            {feed.added.map(({ id, title }) => (
              <View key={id} role="listitem">
                <Link href={{ pathname: '/admin/videos/[id]', params: { id } }} style={styles.link}>
                  <AppText variant="small" color={Colors.link} style={styles.linkText}>
                    {title}
                  </AppText>
                </Link>
              </View>
            ))}
          </View>
        </View>
      )}
    </Panel>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 2 },
  // 44px high for touch: 20 of text and 12 on both sides.
  link: { paddingVertical: 12, alignSelf: 'flex-start', maxWidth: '100%' },
  linkText: { textDecorationLine: 'underline' },
});
