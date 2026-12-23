import { useIsFocused } from 'expo-router';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { useYouTubeConnection } from '@/hooks/use-youtube-connection';
import { api } from '@/lib/api';
import type { TranscriptDraft } from '@/lib/types';

import { hasTranscript } from './publishing';
import { Button, LinkButton } from './ui/button';
import { Dialog } from './ui/dialog';
import { Notice } from './ui/notice';
import { AppText } from './ui/text';

type Draft = TranscriptDraft & { youtubeId: string };
type Message = { tone: 'info' | 'error'; text: string };

const LINK_CHANGED: Message = { tone: 'info', text: 'The link changed, so the transcript was not filled in.' };

/**
 * Puts the captions of the linked YouTube video in the transcript field. An answer is only used while the link still
 * points at the video it was asked for, and never replaces written text without asking.
 */
export function TranscriptFromYouTube({
  youtubeId,
  transcript,
  disabled,
  onWaitingFor,
  onFill,
}: {
  /** From the link as it is now. Null while the link is not a video. */
  youtubeId: string | null;
  transcript: string;
  disabled: boolean;
  /** The video whose transcript is on its way, or null. */
  onWaitingFor: (youtubeId: string | null) => void;
  onFill: (transcript: string) => void;
}) {
  const { connection, refresh } = useYouTubeConnection();
  const focused = useIsFocused();
  const [waitingFor, setWaitingFor] = useState<string | null>(null);
  /** Waiting for a yes or no, because the field already has text. */
  const [offer, setOffer] = useState<Draft | null>(null);
  const [filled, setFilled] = useState<Draft | null>(null);
  const [message, setMessage] = useState<Message | null>(null);
  const run = useRef(0);
  /** Same as waitingFor, but already up to date for a second quick press. */
  const pending = useRef<string | null>(null);
  const box = useRef<ComponentRef<typeof View>>(null);

  // What the form holds when an answer arrives, which may differ from when it was asked for.
  const latest = useRef({ youtubeId, transcript, onWaitingFor });
  useEffect(() => {
    latest.current = { youtubeId, transcript, onWaitingFor };
  });

  useEffect(
    () => () => {
      // A counter, not a node: raising the latest value is what drops an answer still on its way.
      run.current++;
      latest.current.onWaitingFor(null);
    },
    [],
  );

  function wait(id: string | null) {
    pending.current = id;
    setWaitingFor(id);
    onWaitingFor(id);
  }

  function fill(draft: Draft) {
    setOffer(null);
    setFilled(draft);
    setMessage(null);
    onFill(draft.text);
  }

  async function start() {
    if (!youtubeId || pending.current === youtubeId) return;
    const mine = ++run.current;
    wait(youtubeId);
    setMessage(null);
    try {
      const draft = { ...(await api.adminDraftTranscript(youtubeId)), youtubeId };
      if (mine !== run.current) return;
      if (latest.current.youtubeId !== youtubeId) setMessage(LINK_CHANGED);
      else if (!draft.text.trim()) setMessage({ tone: 'error', text: 'YouTube has no captions with text for this video.' });
      else if (hasTranscript(latest.current.transcript)) setOffer(draft);
      else fill(draft);
    } catch (e) {
      if (mine !== run.current) return;
      setMessage(latest.current.youtubeId === youtubeId ? { tone: 'error', text: errorMessage(e) } : LINK_CHANGED);
      // The approval may have ended since this page was opened.
      const now = await refresh();
      if (mine === run.current && now && now.status !== 'connected') box.current?.focus();
    } finally {
      if (mine === run.current) wait(null);
    }
  }

  function cancel() {
    run.current++;
    wait(null);
    setMessage({ tone: 'info', text: 'Cancelled. The transcript was not changed.' });
    // The Cancel button that had the focus is about to go.
    box.current?.focus();
  }

  const waiting = waitingFor !== null && waitingFor === youtubeId;
  const note = waitingFor && !waiting ? LINK_CHANGED : message;
  const status = connection?.status;
  const unavailable =
    status === 'off'
      ? 'Getting transcripts from YouTube is switched off on the server.'
      : status === 'expired'
        ? 'The YouTube approval has expired, so the transcript cannot be fetched. Save your changes, then make a new approval link under Videos.'
        : status === 'not_connected'
          ? 'To get transcripts from YouTube, the channel’s owner has to approve it once. Save your changes, then make an approval link under Videos.'
          : null;
  const otherVideo = filled && youtubeId && filled.youtubeId !== youtubeId && hasTranscript(transcript);

  return (
    <View ref={box} tabIndex={-1} role="group" aria-label="Transcript from YouTube" style={styles.box}>
      {unavailable ? (
        <>
          <AppText variant="small">{unavailable}</AppText>
          {status !== 'off' && (
            <View style={styles.row}>
              <LinkButton href="/admin/videos" dismissTo label="Go to the YouTube connection" variant="secondary" compact />
            </View>
          )}
        </>
      ) : !youtubeId ? (
        <AppText variant="small">Add the YouTube link above to get its transcript.</AppText>
      ) : (
        <View style={styles.row}>
          <Button
            label="Get transcript from YouTube"
            variant="secondary"
            loading={waiting}
            disabled={disabled}
            onPress={() => void start()}
          />
          {waiting && (
            <Button
              label="Cancel"
              variant="ghost"
              aria-label="Cancel getting the transcript"
              onPress={cancel}
            />
          )}
        </View>
      )}
      <View aria-live="polite" style={styles.live}>
        {waiting && <AppText variant="small">Getting the transcript. You can keep working on this page.</AppText>}
        {note && !(unavailable && note.tone === 'error') && (
          <Notice tone={note.tone} announce={false}>
            {note.text}
          </Notice>
        )}
        {otherVideo ? (
          <Notice tone="error" announce={false}>
            The link changed after this transcript was filled in. The text belongs to the earlier video.
          </Notice>
        ) : (
          filled &&
          hasTranscript(transcript) && (
            <Notice announce={false}>
              {filled.automatic
                ? 'This is a draft that YouTube’s speech recognition wrote, so expect mistakes. Before saving, check every name, number and company name against the video.'
                : 'This is a draft and is not saved yet. Check names, numbers and company names before saving.'}
              {/^en\b/i.test(filled.language) || !filled.language
                ? ''
                : ` The captions are not marked as English (language code: ${filled.language}).`}
            </Notice>
          )
        )}
      </View>
      <Dialog
        open={offer !== null && focused}
        title="Replace the transcript?"
        message="The transcript field already has text. The draft from YouTube would replace all of it."
        confirmLabel="Replace"
        cancelLabel="Keep my text"
        danger
        onConfirm={() => offer && fill(offer)}
        onClose={() => {
          setOffer(null);
          setMessage({ tone: 'info', text: 'Your text was kept.' });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { gap: Spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  live: { gap: Spacing.sm },
});
