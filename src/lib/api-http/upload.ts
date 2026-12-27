import { ApiError, type UploadHandle } from '../types';
import { networkError, toApiError } from './request';
import { checkSiteLock, sitePass } from './site-pass';

const MAX_BYTES = 500 * 1024 * 1024;

/** Sends the file as the request body. XMLHttpRequest, because fetch does not report upload progress. */
export function uploadVideo(
  baseUrl: () => string,
  getToken: () => Promise<string | null>,
  file: Blob,
  fileName: string,
  onProgress: (fraction: number) => void,
): UploadHandle {
  const xhr = new XMLHttpRequest();
  const cancelled = new ApiError('unknown', 'The upload was cancelled.');
  let isCancelled = false;

  const run = async () => {
    if (!/\.(mp4|webm|mov)$/i.test(fileName)) throw new ApiError('invalid', 'Please choose an MP4, WebM or MOV video.');
    if (file.size > MAX_BYTES) throw new ApiError('invalid', 'The video must be 500 MB or smaller.');
    const token = await getToken();
    if (isCancelled) throw cancelled;

    const pass = sitePass();
    const path = await new Promise<string>((resolve, reject) => {
      xhr.open('POST', `${baseUrl()}/api/admin/videos?fileName=${encodeURIComponent(fileName)}`);
      xhr.withCredentials = typeof document !== 'undefined';
      if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
      if (pass) xhr.setRequestHeader('X-Site-Pass', pass);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable && e.total > 0) onProgress(e.loaded / e.total);
      };
      xhr.onabort = () => reject(cancelled);
      xhr.onerror = () => reject(networkError());
      xhr.onload = () => {
        checkSiteLock(xhr.status, xhr.responseText, pass);
        if (xhr.status !== 200) return reject(toApiError(xhr.status, xhr.responseText));
        resolve((JSON.parse(xhr.responseText) as { videoPath: string }).videoPath);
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
