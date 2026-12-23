import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Colors, Spacing } from '@/constants/theme';
import { errorMessage } from '@/hooks/errors';
import { api } from '@/lib/api';
import type { Content, ContentInput, TopicSlug, VideoSource } from '@/lib/types';
import { parseYouTubeId } from '@/lib/youtube';

import { Toggle } from './cms/bits';
import { Select } from './cms/select';
import { useTopicChoices } from './cms/use-topic-choices';
import { useUnsavedGuard } from './cms/use-unsaved-guard';
import { listText, missingForPublic } from './publishing';
import { TranscriptFromYouTube } from './transcript-from-youtube';
import { Button } from './ui/button';
import { Choice } from './ui/choice';
import { Field } from './ui/field';
import { Notice } from './ui/notice';
import { SectionTitle } from './ui/section-title';
import { AppText } from './ui/text';
import { UploadPlayer } from './upload-player';
import { VideoUpload } from './video-upload';
import { VisibilitySwitch } from './visibility-switch';
import { YouTubePlayer } from './youtube-player';

const SOURCES = [
  { value: 'youtube', label: 'YouTube link' },
  { value: 'upload', label: 'Upload video' },
] as const satisfies readonly { value: VideoSource; label: string }[];

interface Form {
  source: VideoSource;
  link: string;
  videoPath: string | null;
  title: string;
  caption: string;
  synopsis: string;
  transcript: string;
  topic: TopicSlug | null;
  isSample: boolean;
  isPublic: boolean;
}

function toForm(content?: Content): Form {
  return {
    source: content?.source ?? 'youtube',
    link: content?.youtubeId ? `https://www.youtube.com/watch?v=${content.youtubeId}` : '',
    videoPath: content?.videoPath ?? null,
    title: content?.title ?? '',
    caption: content?.caption ?? '',
    synopsis: content?.synopsis ?? '',
    transcript: content?.transcript ?? '',
    topic: content?.topic ?? null,
    isSample: content?.isSample ?? false,
    isPublic: content?.visibility === 'public',
  };
}

/** Creates a video, or edits `content` when given. */
export function ContentEditor({ content }: { content?: Content }) {
  const router = useRouter();
  const [initial] = useState(() => toForm(content));
  const [form, setForm] = useState(initial);
  const [uploading, setUploading] = useState(false);
  /** The YouTube video whose transcript is on its way. */
  const [drafting, setDrafting] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [tried, setTried] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);

  const set = (change: Partial<Form>) => setForm((f) => ({ ...f, ...change }));
  const dirty = uploading || JSON.stringify(form) !== JSON.stringify(initial);
  const guard = useUnsavedGuard(
    dirty,
    uploading ? 'The upload will be stopped and your changes lost.' : 'Your changes have not been saved.',
  );
  const topics = useTopicChoices();

  const youtubeId = form.source === 'youtube' ? parseYouTubeId(form.link) : null;
  const videoError =
    form.source === 'youtube'
      ? !form.link.trim()
        ? 'Paste a YouTube link.'
        : youtubeId
          ? null
          : 'This is not a YouTube video link.'
      : form.videoPath
        ? null
        : 'Choose a video file to upload.';
  const missing = missingForPublic(form);
  const blockedPublic = form.isPublic && missing.length > 0;

  async function save() {
    if (submitting.current) return;
    setTried(true);
    setError(null);
    if (uploading) return setError('Wait for the upload to finish, or cancel it.');
    if (drafting && drafting === youtubeId) return setError('Wait for the transcript to arrive, or cancel it.');
    if (videoError || !form.title.trim() || blockedPublic) return setError('Fix the problems marked above, then save again.');

    const input: ContentInput = {
      title: form.title.trim(),
      caption: form.caption.trim(),
      synopsis: form.synopsis.trim(),
      transcript: form.transcript.trim(),
      source: form.source,
      youtubeId,
      videoPath: form.source === 'upload' ? form.videoPath : null,
      visibility: form.isPublic ? 'public' : 'private',
      topic: form.topic,
      isSample: form.isSample,
    };
    submitting.current = true;
    setSaving(true);
    try {
      if (content) await api.adminUpdateContent(content.id, input);
      else await api.adminCreateContent(input);
      guard.release();
      router.dismissTo('/admin/videos');
    } catch (e) {
      setError(errorMessage(e));
      submitting.current = false;
      setSaving(false);
    }
  }

  const showVideoError = tried || (form.source === 'youtube' && form.link.trim().length > 0);
  return (
    <View style={styles.form}>
      <View style={styles.section}>
        <SectionTitle>Video</SectionTitle>
        <Choice
          label="Where the video comes from"
          options={SOURCES}
          value={form.source}
          disabled={uploading || saving}
          onChange={(source) => set({ source })}
        />
        {form.source === 'youtube' ? (
          <>
            <Field
              label="YouTube link"
              value={form.link}
              onChangeText={(link) => set({ link })}
              error={showVideoError ? videoError : null}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!saving}
            />
            {youtubeId && (
              <View style={styles.preview}>
                <AppText variant="small">Preview of video {youtubeId}</AppText>
                <YouTubePlayer videoId={youtubeId} title="Preview of the YouTube video" />
              </View>
            )}
          </>
        ) : (
          <>
            {content?.videoPath && form.videoPath === content.videoPath && !uploading && (
              <UploadPlayer id={content.id} videoPath={content.videoPath} title={content.title} />
            )}
            <VideoUpload
              hasVideo={Boolean(form.videoPath)}
              onBusyChange={setUploading}
              onUploaded={(videoPath) => set({ videoPath })}
            />
            {tried && videoError && !uploading && <Notice tone="error">{videoError}</Notice>}
          </>
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle>Details</SectionTitle>
        <Field
          label="Title"
          value={form.title}
          onChangeText={(title) => set({ title })}
          maxLength={200}
          editable={!saving}
          error={tried && !form.title.trim() ? 'Enter a title.' : null}
        />
        <Select<TopicSlug | ''>
          label="Topic"
          options={[{ value: '', label: 'No topic yet' }, ...topics.options]}
          value={form.topic ?? ''}
          disabled={saving}
          onChange={(topic) => set({ topic: topic || null })}
        />
        <Field
          label="Caption"
          hint="A short line shown under the title."
          value={form.caption}
          onChangeText={(caption) => set({ caption })}
          lines={2}
          editable={!saving}
        />
        <Field
          label="Synopsis"
          value={form.synopsis}
          onChangeText={(synopsis) => set({ synopsis })}
          lines={5}
          editable={!saving}
        />
        <Field
          label="Transcript"
          value={form.transcript}
          onChangeText={(transcript) => set({ transcript })}
          lines={10}
          editable={!saving}
        />
        {form.source === 'youtube' && (
          <TranscriptFromYouTube
            youtubeId={youtubeId}
            transcript={form.transcript}
            disabled={saving}
            onWaitingFor={setDrafting}
            onFill={(transcript) => {
              set({ transcript });
              setError(null);
            }}
          />
        )}
      </View>

      <View style={styles.section}>
        <SectionTitle>Visibility</SectionTitle>
        <Toggle
          label="This is a sample"
          hint="Shows a Sample label to visitors. Delete all samples on the Overview page removes it."
          value={form.isSample}
          disabled={saving}
          onChange={(isSample) => set({ isSample })}
        />
        <VisibilitySwitch
          isPublic={form.isPublic}
          label="Public"
          disabled={saving || (!form.isPublic && missing.length > 0)}
          onChange={(isPublic) => set({ isPublic })}
        />
        {missing.length > 0 ? (
          <Notice tone={blockedPublic ? 'error' : 'info'}>
            {blockedPublic
              ? `Add ${listText(missing)}, or switch this to private.`
              : `Add ${listText(missing)} before this can be made public.`}
          </Notice>
        ) : (
          <AppText variant="small">
            {form.isPublic ? 'Everyone can see this video once saved.' : 'Only admins can see this video.'}
          </AppText>
        )}
      </View>

      {error && <Notice tone="error">{error}</Notice>}
      <View style={styles.actions}>
        <Button
          label="Cancel"
          variant="secondary"
          disabled={saving}
          onPress={() => router.dismissTo('/admin/videos')}
        />
        <Button label={content ? 'Save changes' : 'Save video'} loading={saving} onPress={() => void save()} />
      </View>

      {guard.dialog}
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: Spacing.xl },
  section: { gap: Spacing.md },
  preview: { gap: Spacing.sm },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-end',
    gap: Spacing.sm,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.md,
  },
});
