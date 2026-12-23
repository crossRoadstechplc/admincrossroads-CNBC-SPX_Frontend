import type { HomepageSettings } from '@/lib/types';

import { fromClock, toClock } from './formats';

/** HomepageSettings as the form holds them: flat, with the times as typed. */
export interface HomeForm {
  videoId: string | null;
  headline: string;
  summary: string;
  start: string;
  end: string;
  nextVideoIds: string[];
  five: { articleId: string; line: string }[];
  topStoryId: string | null;
  blocks: HomepageSettings['blocks'];
}

/** Always builds its parts in the same order, so that two forms can be compared as text. */
export function toHomeForm(settings: HomepageSettings): HomeForm {
  const { stage } = settings;
  return {
    videoId: stage.videoId,
    headline: stage.headline,
    summary: stage.summary,
    start: toClock(stage.startSeconds),
    end: stage.endSeconds === null ? '' : toClock(stage.endSeconds),
    nextVideoIds: [...settings.nextVideoIds],
    five: settings.five.map(({ articleId, line }) => ({ articleId, line })),
    topStoryId: settings.topStoryId,
    blocks: settings.blocks.map(({ block, visible }) => ({ block, visible })),
  };
}

export function homeProblems(form: HomeForm): { start?: string; end?: string } {
  if (!form.videoId) return {};
  const start = fromClock(form.start);
  const end = form.end.trim() ? fromClock(form.end) : null;
  return {
    start: start === null ? 'Write it as minutes:seconds, such as 0:15.' : undefined,
    end:
      form.end.trim() && end === null
        ? 'Write it as minutes:seconds, such as 0:45, or leave it empty.'
        : end !== null && start !== null && end <= start
          ? 'The end must be after the start.'
          : undefined,
  };
}

export function toSettings(form: HomeForm): HomepageSettings {
  return {
    stage: {
      videoId: form.videoId,
      headline: form.headline.trim(),
      summary: form.summary.trim(),
      startSeconds: fromClock(form.start) ?? 0,
      endSeconds: form.end.trim() ? fromClock(form.end) : null,
    },
    nextVideoIds: form.nextVideoIds,
    five: form.five.map(({ articleId, line }) => ({ articleId, line: line.trim() })),
    topStoryId: form.topStoryId,
    blocks: form.blocks,
  };
}
