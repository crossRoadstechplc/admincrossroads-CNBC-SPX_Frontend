import type { SupabaseClient } from '@supabase/supabase-js';

import { ApiError, type UploadHandle } from '../types';

// The only file that knows where videos are stored. To move them to Cloudflare R2 or Stream,
// replace these three functions and supabase/functions/video-url.
const BUCKET = 'videos';
const MAX_BYTES = 500 * 1024 * 1024;
const TYPES: Record<string, string> = { mp4: 'video/mp4', webm: 'video/webm', mov: 'video/quicktime' };

/** Resolves to a URL that plays for one hour. Only works while the content is public, or for admins. */
export async function getPlayableUrl(client: SupabaseClient, baseUrl: string, contentId: string): Promise<string> {
  const { data, error } = await client.functions.invoke<{ path: string }>('video-url', { body: { contentId } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status === 404) throw new ApiError('not_found', 'This video is no longer available.');
    if (status === 401) throw new ApiError('unauthorized', 'Your session has expired. Please sign in again.');
    if (!status) throw new ApiError('network', 'Could not reach the server. Check your connection and try again.');
    throw new ApiError('unknown', 'The video could not be loaded. Please try again.');
  }
  if (!data) throw new ApiError('unknown', 'The video could not be loaded. Please try again.');
  return `${baseUrl}/storage/v1${data.path}`;
}

export async function deleteVideo(client: SupabaseClient, path: string): Promise<void> {
  await client.storage.from(BUCKET).remove([path]);
}

export function uploadVideo(
  baseUrl: string,
  getHeaders: () => Promise<Record<string, string>>,
  file: Blob,
  fileName: string,
  onProgress: (fraction: number) => void,
): UploadHandle {
  const xhr = new XMLHttpRequest();
  const cancelled = new ApiError('unknown', 'The upload was cancelled.');
  let isCancelled = false;

  const run = async () => {
    const extension = fileName.split('.').pop()?.toLowerCase() ?? '';
    const type = TYPES[extension];
    if (!type) throw new ApiError('invalid', 'Please choose an MP4, WebM or MOV video.');
    if (file.size > MAX_BYTES) throw new ApiError('invalid', 'The video must be 500 MB or smaller.');

    const headers = await getHeaders();
    if (isCancelled) throw cancelled;
    const path = `${Date.now()}-${Math.random().toString(36).slice(2, 12)}.${extension}`;

    await new Promise<void>((resolve, reject) => {
      xhr.open('POST', `${baseUrl}/storage/v1/object/${BUCKET}/${path}`);
      for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
      xhr.setRequestHeader('Content-Type', type);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
      };
      xhr.onabort = () => reject(cancelled);
      xhr.onerror = () => reject(new ApiError('network', 'The upload was interrupted. Please try again.'));
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) return resolve();
        if (/row-level security|unauthorized/i.test(xhr.responseText)) {
          return reject(new ApiError('forbidden', 'Only admins can upload videos.'));
        }
        if (/exceeded the maximum|too large/i.test(xhr.responseText)) {
          return reject(new ApiError('invalid', 'The video is too large.'));
        }
        reject(new ApiError('unknown', 'The upload failed. Please try again.'));
      };
      xhr.send(file);
    });
    onProgress(1);
    return path;
  };

  return {
    promise: run(),
    cancel() {
      isCancelled = true;
      xhr.abort();
    },
  };
}
