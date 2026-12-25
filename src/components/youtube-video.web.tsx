import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';
import { parseYouTubeId } from '@/lib/youtube';

import { Picture } from './thumbnail';
import { Icon } from './ui/icon';
import { YouTubePlayer } from './youtube-player.web';
import type { YouTubeVideoProps } from './youtube-video-types';

/**
 * Our own picture and button first. YouTube's player is loaded only after a press, takes the place of the picture and
 * starts by itself. YouTube allows nothing on top of its player, so nothing is drawn there. Where the browser does not
 * let it start, the player waits with its own play button.
 */
export function YouTubeVideo({ videoId, title, topic, onPlaying }: YouTubeVideoProps) {
  const [pressed, setPressed] = useState(false);
  // The player says what is wrong with a link that is not valid.
  if (pressed || parseYouTubeId(videoId) !== videoId) {
    return <YouTubePlayer videoId={videoId} title={title} onPlaying={onPlaying} start={pressed} />;
  }
  return (
    <Pressable role="button" aria-label={`Play video: ${title}`} onPress={() => setPressed(true)} style={styles.frame}>
      {(state) => (
        <>
          <Picture youtubeId={videoId} topic={topic} seed={videoId} large now />
          <View style={styles.middle}>
            <View style={[styles.button, (state.pressed || (state as { hovered?: boolean }).hovered) && styles.over]}>
              <Icon name="play" size={40} color={Colors.accent} />
            </View>
          </View>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  frame: { width: '100%', aspectRatio: 16 / 9, backgroundColor: Colors.text },
  middle: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, alignItems: 'center', justifyContent: 'center' },
  // The line keeps it visible on our own drawing, which is navy too.
  button: { width: 80, height: 80, borderWidth: 2, borderColor: Colors.onPrimary, alignItems: 'center', justifyContent: 'center', backgroundColor: Colors.primary },
  over: { backgroundColor: Colors.primaryPressed },
});
