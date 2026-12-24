import { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { shareContent } from '@/hooks/share';
import { useLoginGate } from '@/hooks/use-login-gate';
import { api } from '@/lib/api';

import { Button } from './ui/button';
import { Icon } from './ui/icon';
import { Notice } from './ui/notice';
import { Views } from './ui/views';

/** Likes, shares and views of a video, or likes and shares of an article. `path` is the page's own address. */
export function EngagementBar({
  content,
  path,
}: {
  content: {
    id: string;
    title: string;
    likeCount: number;
    shareCount: number;
    /** Videos only. */
    viewCount?: number;
    youtubeId: string | null;
  };
  path: string;
}) {
  const [like, setLike] = useState({ liked: false, count: content.likeCount });
  const [shares, setShares] = useState(content.shareCount);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'info' | 'error'; text: string } | null>(null);
  const liking = useRef(false);
  const { account, allow, loggedOut } = useLoginGate(path);
  const accountId = account?.id;
  const liked = Boolean(account) && like.liked;

  useEffect(() => {
    if (!accountId) return;
    let active = true;
    api.hasLiked(content.id).then(
      // A like in progress is newer than this answer.
      (liked) => active && !liking.current && setLike((s) => ({ ...s, liked })),
      () => {}, // Only the filled heart is missing; pressing it still works.
    );
    return () => {
      active = false;
    };
  }, [content.id, accountId]);

  async function toggleLike() {
    if (liking.current || !allow('engage', (text) => setNotice({ tone: 'error', text }))) return;
    liking.current = true;
    const before = like;
    setNotice(null);
    setLike({ liked: !before.liked, count: Math.max(0, before.count + (before.liked ? -1 : 1)) });
    try {
      const result = await api.setLiked(content.id, !before.liked);
      setLike({ liked: result.liked, count: result.likeCount });
    } catch (error) {
      setLike(before);
      if (!(await loggedOut(error))) setNotice({ tone: 'error', text: errorMessage(error) });
    } finally {
      liking.current = false;
    }
  }

  async function share() {
    setSharing(true);
    setNotice(null);
    try {
      let result;
      try {
        // Must run first: browsers only allow sharing directly after a tap.
        result = await shareContent(path, content.title, content.youtubeId);
      } catch {
        setNotice({
          tone: 'error',
          text:
            Platform.OS === 'web'
              ? 'The link could not be shared. Copy it from the address bar instead.'
              : 'This could not be shared. Please try again.',
        });
        return;
      }
      if (result === 'cancelled') return;
      if (result === 'copied') setNotice({ tone: 'info', text: 'Link copied.' });
      try {
        setShares((await api.recordShare(content.id)).shareCount);
      } catch {
        // The share itself worked, so a failed count is not worth an error message.
      }
    } finally {
      setSharing(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <Button
          variant="secondary"
          label={`${liked ? 'Liked' : 'Like'} · ${like.count.toLocaleString('en-GB')}`}
          aria-label={`Like, ${like.count}`}
          pressed={liked}
          icon={<Icon name={liked ? 'heart-filled' : 'heart'} color={liked ? Colors.destructive : Colors.primary} />}
          onPress={toggleLike}
        />
        <Button
          variant="secondary"
          label={`Share · ${shares.toLocaleString('en-GB')}`}
          aria-label={`Share, ${shares}`}
          icon={<Icon name="share" color={Colors.primary} />}
          disabled={sharing}
          onPress={share}
        />
        <Views count={content.viewCount} variant="label" />
      </View>
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    gap: Spacing.sm,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: Spacing.sm, rowGap: Spacing.sm },
});
