import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { StyleSheet, View, type TextInputInstance } from 'react-native';

import { Button, LinkButton } from '@/components/ui/button';
import { Notice } from '@/components/ui/notice';
import { AppText } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatTime, plural } from '@/hooks/format';
import { api } from '@/lib/api';
import type { FetchHours, NewsroomStatus } from '@/lib/types';

import { Saved, Toggle } from './bits';
import { formatDateTime, formatNotBefore, formatRecent } from './formats';
import { NewsroomTopics, tidyTopic, topicError } from './newsroom-topics';
import { Panel, PanelGroup } from './panel';
import { refreshReviewCounts } from './review-counts';
import { Select } from './select';
import { useAdminData } from './use-admin-data';

const load = () => api.adminGetNewsroom();
/** While a round is going on, its state is asked for this often. */
const LOOK_AGAIN = 4_000;
/** How often it is checked whether the AI's limit has passed. */
const TICK = 10_000;
const LIMITS = Array.from({ length: 20 }, (_, i) => ({ value: String(i + 1), label: `At most ${plural(i + 1, 'draft')} a day` }));

const HOURS = ([24, 36, 72] as const).map((hours) => ({ value: String(hours) as `${FetchHours}`, label: `The past ${hours} hours` }));

/** One change of the settings. Topics are single steps, so that a step that fails does not take others with it. */
type Change = { enabled: boolean } | { dailyLimit: number } | { add: string } | { remove: string };
type Settings = Pick<NewsroomStatus, 'enabled' | 'dailyLimit' | 'extraTopics'>;

function apply(settings: Settings, change: Change): Settings {
  if ('add' in change) return { ...settings, extraTopics: [...settings.extraTopics, change.add] };
  if ('remove' in change) return { ...settings, extraTopics: settings.extraTopics.filter((topic) => topic !== change.remove) };
  return { ...settings, ...change };
}

/** The switch for automatic drafts, their daily limit, and a way to start a round now. */
export function NewsroomPanel({ onFinished }: { onFinished: () => void }) {
  const { data, error, setData, refresh, retry } = useAdminData(load, { onFocus: true });
  const focused = useIsFocused();
  const [failed, setFailed] = useState<string | null>(null);
  const [done, setDone] = useState<{ text: string; drafts?: boolean } | null>(null);
  /** Shown already, but not yet confirmed by the server. */
  const [pending, setPending] = useState<(Change & { id: number })[]>([]);
  const [hours, setHours] = useState<`${FetchHours}`>('24');
  const [topic, setTopic] = useState('');
  const [topicProblem, setTopicProblem] = useState<string | null>(null);
  const topicField = useRef<TextInputInstance>(null);
  const [starting, setStarting] = useState(false);
  const running = Boolean(data?.running);
  const drafted = data?.draftedToday ?? 0;
  const [now, setNow] = useState(() => Date.now());
  // A server from before these two fields leaves them out.
  const aiReady = formatNotBefore(data?.aiReadyAt, now);
  const bestTime = data?.bestFetchAt ? formatTime(data.bestFetchAt) : '';
  const limitProblem = Boolean(data?.problem?.includes('429'));
  const stopped = Boolean(aiReady) || limitProblem;
  // Said in the notice about the limit instead. It is over, and no problem any more, once that time has passed.
  const problem = limitProblem && data?.aiReadyAt ? null : data?.problem;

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
  const before = useRef<number | null>(null);
  const finished = useRef(onFinished);
  useEffect(() => {
    finished.current = onFinished;
  });
  useEffect(() => {
    if (running) {
      before.current ??= drafted;
    } else if (before.current !== null) {
      const fresh = Math.max(0, drafted - before.current);
      before.current = null;
      setDone({
        text: `${stopped ? 'The round stopped at the AI’s limit.' : 'Finished.'} ${fresh ? `${plural(fresh, 'new draft')} to review.` : 'There are no new drafts.'}`,
        drafts: fresh > 0,
      });
      void refreshReviewCounts();
      finished.current();
    }
  }, [running, drafted, stopped]);

  /** The topics as the server has them, for a change that waits for the one before it. */
  const topicsSaved = useRef<string[]>([]);
  useEffect(() => {
    topicsSaved.current = data?.extraTopics ?? [];
  }, [data]);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const failures = useRef(0);
  const lastId = useRef(0);

  /** Saves one change after those before it, so that quick changes neither get lost nor overtake each other. Null when it worked. */
  function send(change: Change): Promise<string | null> {
    const id = ++lastId.current;
    setPending((list) => [...list, { ...change, id }]);
    setFailed(null);
    setDone(null);
    const work = queue.current.then(async () => {
      let problem: string | null = null;
      try {
        const isTopic = 'add' in change || 'remove' in change;
        const status = await api.adminSetNewsroom(
          isTopic ? { extraTopics: apply({ enabled: false, dailyLimit: 0, extraTopics: topicsSaved.current }, change).extraTopics } : change,
        );
        topicsSaved.current = status.extraTopics ?? [];
        setData(() => status);
      } catch (e) {
        failures.current++;
        problem = errorMessage(e);
      }
      setPending((list) => list.filter((other) => other.id !== id));
      return problem;
    });
    queue.current = work;
    return work;
  }

  async function change(input: { enabled: boolean } | { dailyLimit: number }) {
    const problem = await send(input);
    if (problem) setFailed(problem);
    else if ('dailyLimit' in input) setDone({ text: `Saved: at most ${plural(input.dailyLimit, 'draft')} a day.` });
  }

  async function addTopic() {
    const name = tidyTopic(topic);
    const wrong = topicError(name, topics);
    setTopicProblem(wrong);
    topicField.current?.focus();
    if (wrong) return;
    setTopic('');
    const problem = await send({ add: name });
    if (!problem) return setDone({ text: `Topic added: ${name}` });
    setTopicProblem(`“${name}” was not added. ${problem}`);
    // Unless the next one is already being typed.
    setTopic((typed) => typed || name);
  }

  async function removeTopic(name: string) {
    setTopicProblem(null);
    const problem = await send({ remove: name });
    if (problem) setTopicProblem(`“${name}” was not removed. ${problem}`);
    else setDone({ text: `Topic removed: ${name}` });
  }

  async function fetchNow() {
    if (topic.trim()) {
      setTopicProblem('This topic is not added yet. Press Add, or empty the field.');
      topicField.current?.focus();
      return;
    }
    setStarting(true);
    setFailed(null);
    setDone(null);
    // With the topics that are on the screen: if one of them could not be saved, that is said and nothing starts.
    const failedBefore = failures.current;
    await queue.current;
    if (failures.current === failedBefore) {
      try {
        const status = await api.adminRunNewsroom(Number(hours) as FetchHours);
        before.current = drafted;
        setData(() => status);
      } catch (e) {
        setFailed(errorMessage(e));
      }
    }
    setStarting(false);
  }

  const settings = pending.reduce<Settings>(apply, {
    enabled: Boolean(data?.available && data.enabled),
    dailyLimit: data?.dailyLimit ?? 1,
    extraTopics: data?.extraTopics ?? [],
  });
  const topics = settings.extraTopics;
  const on = settings.enabled;
  const switching = pending.some((change) => 'enabled' in change);
  const wrong = failed
    ? 'Last action failed'
    : !data
      ? error && 'Could not be loaded'
      : !data.available
        ? 'The server has no AI key yet'
        : problem && !running
          ? 'Last round had a problem'
          : null;
  const status = !data
    ? 'Loading'
    : running
      ? 'Reading the outlets now'
      : aiReady
        ? `AI available again ${aiReady.day === 'today' ? '' : `${aiReady.day} `}at ${aiReady.time}`
        : data.enabled
          ? `On, ${data.draftedToday} of ${data.dailyLimit} drafts today`
          : 'Off';

  return (
    <PanelGroup>
      <Panel name="newsroom" title="Automatic drafts" status={wrong || status} problem={Boolean(wrong)}>
        {!data && (
          <View style={styles.row}>
            <AppText variant="small" style={styles.text}>
              {error ? 'Not known right now.' : 'Loading.'}
            </AppText>
            {error && <Button label="Try again" variant="secondary" compact onPress={retry} />}
          </View>
        )}
        {error && <Notice tone="error">The state could not be loaded. {error}</Notice>}
        {data && (
          <AppText variant="small">
            {data.available
              ? 'Stories from the outlets become article drafts, which wait under To review. Nothing is published without you.'
              : 'The server has no AI key yet, so no drafts can be written. You can already add and change the outlets below.'}
          </AppText>
        )}
        {data?.available && (
          <>
            <View role="group" aria-label="Automatic" style={styles.part}>
              <AppText variant="headlineSmall" level={3}>
                Automatic
              </AppText>
              <AppText variant="small">Automatic fetching looks at the past 24 hours, for stories about business and Ethiopia.</AppText>
              <Toggle
                label="Write drafts automatically"
                hint={switching ? (on ? 'Switching on' : 'Switching off') : on ? 'On' : 'Off'}
                value={on}
                onChange={(enabled) => void change({ enabled })}
              />
              <View style={styles.limit}>
                <Select
                  label="Daily limit"
                  options={LIMITS}
                  value={String(settings.dailyLimit)}
                  onChange={(limit) => void change({ dailyLimit: Number(limit) })}
                />
              </View>
              <AppText variant="small">The daily limit also counts drafts fetched by hand.</AppText>
            </View>
            <View role="group" aria-label="Fetch by hand" style={styles.part}>
              <AppText variant="headlineSmall" level={3}>
                Fetch by hand
              </AppText>
              <View style={styles.limit}>
                <Select label="Stories from" options={HOURS} value={hours} onChange={setHours} />
              </View>
              <NewsroomTopics
                topics={topics}
                text={topic}
                error={topicProblem}
                field={topicField}
                onText={(text) => {
                  setTopic(text);
                  setTopicProblem(null);
                }}
                onAdd={() => void addTopic()}
                onRemove={(name) => void removeTopic(name)}
              />
              {aiReady ? (
                <Notice>
                  The AI has no requests left for now. Fetch again after {aiReady.time} {aiReady.day}, Addis Ababa time. Waiting stories are kept.
                </Notice>
              ) : bestTime ? (
                <AppText variant="small">
                  <AppText variant="label">Best time to fetch: just after {bestTime}, Addis Ababa time.</AppText> The AI’s daily requests start again then.
                </AppText>
              ) : null}
              <View style={styles.link}>
                <Button
                  label={running ? 'Reading the outlets' : 'Fetch now'}
                  aria-label={running ? 'Reading the outlets' : 'Fetch now: read stories and write drafts'}
                  loading={starting || running}
                  onPress={() => void fetchNow()}
                />
              </View>
            </View>
            <View style={[styles.part, styles.facts]}>
              <AppText variant="small">
                Drafted today: {data.draftedToday} of {data.dailyLimit}
                {data.draftedToday >= data.dailyLimit ? '. The limit is reached. It starts again at midnight in Addis Ababa.' : ''}
              </AppText>
              <AppText variant="small">
                Last round: {data.lastRunAt ? formatDateTime(data.lastRunAt) : 'Never'}
                {problem && data.lastSuccessAt ? `. Last one without problems: ${formatRecent(data.lastSuccessAt)}` : ''}
              </AppText>
            </View>
          </>
        )}
        {failed && <Notice tone="error">{failed}</Notice>}
        {data?.available && problem && !running && !failed && <Notice tone="error">{problem}</Notice>}
        <Saved>{running ? 'Reading the outlets and writing drafts. This can take a few minutes, and you may leave this page.' : done?.text}</Saved>
        {done?.drafts && !running && (
          <View style={styles.link}>
            <LinkButton href="/admin/review" label="Open the drafts" variant="secondary" compact />
          </View>
        )}
      </Panel>
    </PanelGroup>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 200 },
  part: { gap: 12, paddingTop: Spacing.md, borderTopWidth: 1, borderTopColor: Colors.border },
  limit: { width: '100%', maxWidth: 320 },
  facts: { gap: 2 },
  link: { alignSelf: 'flex-start' },
});
