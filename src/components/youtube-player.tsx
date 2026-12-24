import Constants from 'expo-constants';
import { useIsFocused } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import { WebView, type WebViewMessageEvent } from 'react-native-webview';

import { Colors, Spacing } from '@/constants/theme';
import { parseYouTubeId } from '@/lib/youtube';

import { Button } from './ui/button';
import { Notice } from './ui/notice';
import { AppText } from './ui/text';

const PLAYER_ORIGIN = 'https://www.youtube-nocookie.com';
/** YouTube requires apps to name themselves with their ID as the referring address, or it refuses to play (error 153). */
const APP_ID = Constants.expoConfig?.android?.package ?? Constants.expoConfig?.ios?.bundleIdentifier;
const APP_ORIGIN = `https://${(APP_ID ?? 'com.crossroadstech.cnbcspx').toLowerCase()}`;
const START_TIMEOUT_MS = 15_000;
const OFFLINE = 'The video could not be loaded. Check your connection and try again.';

function describe(code: number): string {
  // YouTube sends 150 both for missing videos and for ones that may not be embedded.
  if ([100, 101, 150].includes(code)) {
    return 'YouTube will not play this video here. It may be unavailable, private, or not allowed in other apps.';
  }
  return 'This video cannot be played right now. Please try again later.';
}

/** A page with nothing but YouTube's own player. `id` is a validated video ID, so it is safe inside the markup. */
function playerPage(id: string): string {
  const query = new URLSearchParams({ playsinline: '1', rel: '0', enablejsapi: '1', origin: APP_ORIGIN });
  const src = `${PLAYER_ORIGIN}/embed/${id}?${query}`.replace(/&/g, '&amp;');
  return `<!doctype html>
<html lang="en">
<head>
<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
<meta name="referrer" content="strict-origin-when-cross-origin">
<style>html, body { margin: 0; height: 100%; background: #000; overflow: hidden } iframe { border: 0; width: 100%; height: 100%; display: block }</style>
</head>
<body>
<iframe id="player" title="YouTube video player" src="${src}" referrerpolicy="strict-origin-when-cross-origin"
  allow="accelerometer; autoplay; encrypted-media; fullscreen; gyroscope; picture-in-picture" allowfullscreen></iframe>
<script>
  var frame = document.getElementById('player');
  var tell = function (message) { window.ReactNativeWebView.postMessage(JSON.stringify(message)); };
  var ask = function (message) {
    message.id = 1; message.channel = 'widget';
    frame.contentWindow.postMessage(JSON.stringify(message), '${PLAYER_ORIGIN}');
  };
  window.pausePlayer = function () { ask({ event: 'command', func: 'pauseVideo', args: [] }); };
  // The player answers only once its own script runs, so keep asking until it does.
  var asking = setInterval(function () { ask({ event: 'listening' }); }, 250);
  window.addEventListener('message', function (event) {
    if (event.origin !== '${PLAYER_ORIGIN}' || event.source !== frame.contentWindow) return;
    var data;
    try { data = JSON.parse(event.data); } catch (e) { return; }
    if (asking) {
      clearInterval(asking); asking = null;
      ask({ event: 'command', func: 'addEventListener', args: ['onError'] });
      ask({ event: 'command', func: 'addEventListener', args: ['onStateChange'] });
      tell({ type: 'ready' });
    }
    if (data.event === 'onError') tell({ type: 'error', code: Number(data.info) });
    // 1 is YouTube's number for a video that is playing.
    if (data.event === 'onStateChange' && data.info === 1) tell({ type: 'playing' });
  });
  var onFullscreen = function () {
    tell({ type: 'fullscreen', on: Boolean(document.fullscreenElement || document.webkitFullscreenElement) });
  };
  document.addEventListener('fullscreenchange', onFullscreen);
  document.addEventListener('webkitfullscreenchange', onFullscreen);
</script>
</body>
</html>`;
}

/** Plays inside the app with YouTube's own player, controls and logo. */
export function YouTubePlayer({
  videoId,
  title,
  onPlaying,
}: {
  videoId: string;
  title: string;
  /** Called each time it starts to play. */
  onPlaying?: () => void;
}) {
  const id = parseYouTubeId(videoId) === videoId ? videoId : null;
  const [attempt, setAttempt] = useState(0);
  if (!id) return <Notice tone="error">This video cannot be played because its YouTube link is not valid.</Notice>;
  // A new video, or a retry, starts from scratch.
  return (
    <Player
      key={`${id}:${attempt}`}
      id={id}
      title={title}
      onPlaying={onPlaying}
      onRetry={() => setAttempt((n) => n + 1)}
    />
  );
}

function Player({
  id,
  title,
  onPlaying,
  onRetry,
}: {
  id: string;
  title: string;
  onPlaying?: () => void;
  onRetry: () => void;
}) {
  const web = useRef<WebView<object>>(null);
  const [state, setState] = useState<'starting' | 'ready' | 'failed'>('starting');
  const [problem, setProblem] = useState<string | null>(null);
  const [fullscreen, setFullscreen] = useState(false);
  const focused = useIsFocused();
  const { height } = useWindowDimensions();
  const source = useMemo(() => ({ html: playerPage(id), baseUrl: `${APP_ORIGIN}/` }), [id]);

  useEffect(() => {
    if (state !== 'starting') return;
    const timer = setTimeout(() => setState('failed'), START_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [state]);

  // YouTube does not allow playing in the background.
  useEffect(() => {
    if (!focused) web.current?.injectJavaScript('window.pausePlayer && pausePlayer(); true;');
  }, [focused]);
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'background') web.current?.injectJavaScript('window.pausePlayer && pausePlayer(); true;');
    });
    return () => subscription.remove();
  }, []);

  // Android's back button leaves fullscreen first, not the page.
  useEffect(() => {
    if (!fullscreen) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      web.current?.injectJavaScript('document.exitFullscreen && document.exitFullscreen(); true;');
      return true;
    });
    return () => subscription.remove();
  }, [fullscreen]);

  function onMessage(event: WebViewMessageEvent) {
    let message: { type?: string; code?: number; on?: boolean };
    try {
      message = JSON.parse(event.nativeEvent.data);
    } catch {
      return;
    }
    if (message.type === 'ready') setState('ready');
    else if (message.type === 'error') setProblem(describe(Number(message.code)));
    else if (message.type === 'playing') onPlaying?.();
    else if (message.type === 'fullscreen') setFullscreen(message.on === true);
  }

  return (
    // On a phone held sideways the whole player still fits under the header.
    <View style={[styles.wrap, { maxWidth: Math.max(320, height * 0.6 * (16 / 9)) }]}>
      <View role="group" aria-label={title} style={styles.frame}>
        {state !== 'failed' && (
          <WebView<object>
            ref={web}
            source={source}
            style={styles.web}
            onMessage={onMessage}
            allowsInlineMediaPlayback
            allowsFullscreenVideo
            scrollEnabled={false}
            bounces={false}
            allowsLinkPreview={false}
            // With a narrower list, the library itself would open other addresses, such as the YouTube app.
            originWhitelist={['*']}
            onShouldStartLoadWithRequest={({ url, isTopFrame }) => {
              if (url === 'about:blank' || url === `${APP_ORIGIN}/` || url.startsWith(`${PLAYER_ORIGIN}/embed/`)) return true;
              // iOS also asks about frames inside the player, which it needs. Android only asks about leaving the page.
              return !isTopFrame && url.startsWith('https://');
            }}
            // Links that want a new window go nowhere, so nothing replaces the player or opens another app.
            onOpenWindow={() => {}}
            onError={() => setState('failed')}
            // The system can stop the page to free memory.
            onRenderProcessGone={() => setState('failed')}
            onContentProcessDidTerminate={() => setState('failed')}
          />
        )}
        {state === 'starting' && (
          <View pointerEvents="none" style={styles.cover}>
            <ActivityIndicator color={Colors.onPrimary} aria-label="Loading video" />
          </View>
        )}
        {state === 'failed' && (
          <View role="alert" style={styles.cover}>
            <AppText variant="label" color={Colors.onPrimary} style={styles.center}>
              {OFFLINE}
            </AppText>
            <Button label="Try again" variant="secondary" onPress={onRetry} />
          </View>
        )}
      </View>
      {problem && <Notice tone="error">{problem}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: '100%', alignSelf: 'center', gap: Spacing.sm },
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.text, overflow: 'hidden' },
  web: { flex: 1, backgroundColor: Colors.text },
  cover: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    padding: Spacing.md,
    gap: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center', maxWidth: 440 },
});
