import { useRef, useState, type ComponentRef } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { formatDate } from '@/hooks/format';
import { SEND_LINK_LABEL, sendLink } from '@/hooks/send-link';
import { useYouTubeConnection } from '@/hooks/use-youtube-connection';
import { api } from '@/lib/api';
import type { YouTubeConnection } from '@/lib/types';

import { Panel } from './cms/panel';
import { Button } from './ui/button';
import { Dialog } from './ui/dialog';
import { Notice } from './ui/notice';
import { AppText } from './ui/text';

function describe({ status, channelTitle, connectedAt }: YouTubeConnection): string {
  switch (status) {
    case 'connected': {
      const date = connectedAt ? formatDate(connectedAt) : '';
      return `Connected to ${channelTitle || 'the channel'}${date ? ` since ${date}` : ''}.`;
    }
    case 'expired':
      return 'Expired. Google no longer accepts the approval, so the channel’s owner has to approve again.';
    case 'off':
      return 'Off. Google is not set up on the server.';
    default:
      return 'Not connected. The channel’s owner has to approve once.';
  }
}

const SHORT = {
  connected: 'Connected',
  expired: 'Approval ended',
  off: 'Off',
  not_connected: 'Not connected',
} as const satisfies Record<YouTubeConnection['status'], string>;

/** Lets an admin ask the YouTube channel's owner for access to captions. */
export function YouTubeConnectionPanel() {
  const { connection, error: checkError, refresh, replace } = useYouTubeConnection();
  const [working, setWorking] = useState<'check' | 'invite' | 'disconnect' | null>(null);
  // The link gives access to whoever opens it first, so it lives only here: not in the address, storage or logs.
  const [invite, setInvite] = useState<{ url: string; expiresAt: string } | null>(null);
  const [message, setMessage] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [disconnectError, setDisconnectError] = useState<string | null>(null);
  const busy = useRef(false);
  const box = useRef<ComponentRef<typeof View>>(null);

  async function run(kind: 'check' | 'invite' | 'disconnect', action: () => Promise<void>, failed: (text: string) => void) {
    if (busy.current) return;
    busy.current = true;
    setWorking(kind);
    setMessage(null);
    try {
      await action();
    } catch (e) {
      failed(errorMessage(e));
    } finally {
      busy.current = false;
      setWorking(null);
    }
  }

  const showError = (text: string) => setMessage({ tone: 'error', text });

  const check = () =>
    run(
      'check',
      async () => {
        const now = await refresh();
        if (now) setMessage({ tone: 'info', text: `Checked at ${new Date().toLocaleTimeString('en-GB')}.` });
      },
      showError,
    );

  const createInvite = () =>
    run(
      'invite',
      async () => {
        // The old link may stop working even if the answer to this never arrives.
        setInvite(null);
        setInvite(await api.adminCreateYouTubeInvite());
      },
      showError,
    );

  const disconnect = () =>
    run(
      'disconnect',
      async () => {
        setDisconnectError(null);
        await api.adminDisconnectYouTube();
        replace({ status: 'not_connected', channelTitle: null, connectedAt: null });
        setInvite(null);
        setConfirming(false);
      },
      setDisconnectError,
    );

  async function send(url: string) {
    setMessage(null);
    try {
      const text = await sendLink(url);
      if (text) setMessage({ tone: 'info', text });
    } catch {
      showError('The link could not be copied. Select it and copy it yourself.');
    }
  }

  const status = connection?.status;
  const canInvite = status === 'not_connected' || status === 'expired';
  const wrong =
    status === 'expired'
      ? SHORT.expired
      : checkError
        ? 'Could not be checked'
        : message?.tone === 'error'
          ? 'Last action failed'
          : null;
  const short = !status
    ? 'Checking'
    : status === 'connected' && connection?.channelTitle
      ? `Connected to ${connection.channelTitle}`
      : SHORT[status];
  return (
    <Panel name="youtube-connection" title="Transcripts from YouTube" status={wrong ?? short} problem={Boolean(wrong)}>
      <View ref={box} tabIndex={-1} style={styles.inside}>
        <View style={styles.row}>
          <View style={styles.text}>
            <View aria-live="polite">
              <AppText variant="small">
                {connection ? describe(connection) : checkError ? 'The connection could not be checked.' : 'Checking the connection.'}
              </AppText>
            </View>
          </View>
          <View style={styles.actions}>
            <Button
              label="Check again"
              variant="secondary"
              compact
              aria-label="Check the YouTube connection again"
              loading={working === 'check'}
              disabled={working !== null}
              onPress={() => void check()}
            />
            {canInvite && (
              <Button
                label={invite ? 'Create a new link' : 'Create approval link'}
                compact
                loading={working === 'invite'}
                disabled={working !== null}
                onPress={() => void createInvite()}
              />
            )}
            {status === 'connected' && (
              <Button
                label="Disconnect"
                variant="ghost"
                compact
                aria-label="Disconnect YouTube"
                disabled={working !== null}
                onPress={() => setConfirming(true)}
              />
            )}
          </View>
        </View>
        {canInvite && (
          <View aria-live="polite" style={styles.invite}>
            {invite && (
              <>
                <AppText variant="label">Approval link, valid until {formatDate(invite.expiresAt)}</AppText>
                <View style={styles.row}>
                  <AppText variant="small" color={Colors.text} selectable style={styles.link}>
                    {invite.url}
                  </AppText>
                  <Button label={SEND_LINK_LABEL} variant="secondary" compact onPress={() => void send(invite.url)} />
                </View>
              </>
            )}
            <AppText variant="small">
              Send the link privately to the channel’s owner, who opens it and approves on Google’s page. It works once, and
              a new link cancels the old one.
            </AppText>
          </View>
        )}
        <View aria-live="polite">
          {(message || checkError) && (
            <Notice tone={message?.tone ?? 'error'} announce={false}>
              {message?.text ?? checkError}
            </Notice>
          )}
        </View>
        <Dialog
          open={confirming}
          title="Disconnect YouTube?"
          message="Transcripts can no longer be fetched until the channel’s owner approves again. Saved transcripts stay."
          confirmLabel="Disconnect"
          danger
          busy={working === 'disconnect'}
          error={disconnectError}
          onConfirm={() => void disconnect()}
          onClose={() => {
            setConfirming(false);
            setDisconnectError(null);
          }}
          onClosed={() => {
            // The Disconnect button that had the focus is gone after a success.
            if (status !== 'connected') box.current?.focus();
          }}
        />
      </View>
    </Panel>
  );
}

const styles = StyleSheet.create({
  inside: { gap: Spacing.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 240, gap: 2 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: Spacing.sm },
  invite: { gap: Spacing.sm },
  link: { flexGrow: 1, flexShrink: 1, flexBasis: 240, minWidth: 0, maxWidth: '100%' },
});
