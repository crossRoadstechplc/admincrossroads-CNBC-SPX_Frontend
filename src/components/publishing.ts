import type { ContentInput } from '@/lib/types';

/** What the database still needs before it accepts this content as public. */
export function missingForPublic(content: Pick<ContentInput, 'title' | 'synopsis' | 'transcript'>): string[] {
  const missing: string[] = [];
  if (!content.title.trim()) missing.push('a title');
  if (!content.synopsis.trim()) missing.push('a synopsis');
  if (!content.transcript.trim()) missing.push('a transcript');
  return missing;
}

export function listText(parts: string[]): string {
  if (parts.length < 2) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}`;
}

/** False when the transcript is empty or still the stand-in text, "Transcript to be added." */
export function hasTranscript(transcript: string): boolean {
  return !/^(?:transcript to be added\.?)?$/i.test(transcript.trim());
}
