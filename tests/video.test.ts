import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { anonKey, cleanUp, guest, makeContent, member, rejects, service, stored, track, url, visitor, youtubeInput, type Person } from './helpers';

// Node has no XMLHttpRequest. This stand-in sends real requests, so the server's answers are real.
// Progress events and aborting a transfer already under way come from the browser and are not covered here.
class FetchXhr {
  upload: { onprogress?: (e: { lengthComputable: boolean; loaded: number; total: number }) => void } = {};
  onload?: () => void;
  onerror?: () => void;
  onabort?: () => void;
  status = 0;
  responseText = '';
  private target = '';
  private headers: Record<string, string> = {};
  private controller = new AbortController();
  open(_method: string, target: string) { this.target = target; }
  setRequestHeader(name: string, value: string) { this.headers[name] = value; }
  abort() { this.controller.abort(); }
  send(body: Blob) {
    fetch(this.target, { method: 'POST', headers: this.headers, body, signal: this.controller.signal })
      .then(async (res) => {
        this.upload.onprogress?.({ lengthComputable: true, loaded: body.size, total: body.size });
        this.status = res.status;
        this.responseText = await res.text();
        this.onload?.();
      })
      .catch(() => (this.controller.signal.aborted ? this.onabort?.() : this.onerror?.()));
  }
}
(globalThis as any).XMLHttpRequest = FetchXhr;

const BYTES = 'not a real video, only test bytes';
const file = (type = 'video/mp4') => new Blob([BYTES], { type });
const uploaded = new Set<string>();
let admin: Person, reader: Person, someGuest: Person;

before(async () => { [admin, reader, someGuest] = await Promise.all([member('Admin', true), member('Reader'), guest()]); });
after(async () => {
  await service.storage.from('videos').remove([...uploaded]);
  await cleanUp();
});

async function upload() {
  const progress: number[] = [];
  const path = await admin.api.adminUploadVideo(file(), 'My clip.MP4', (f) => progress.push(f)).promise;
  uploaded.add(path);
  assert.equal(progress.at(-1), 1);
  return path;
}
const exists = async (path: string) => (await service.storage.from('videos').exists(path)).data;

test('a video plays only while its content is public, or for admins', async () => {
  const videoPath = await upload();
  const input = youtubeInput({ source: 'upload', youtubeId: null, videoPath, visibility: 'private' });
  const content = await admin.api.adminCreateContent(input);
  track.content(content.id);

  const play = async (person: { api: Person['api'] }) => {
    const res = await fetch(await person.api.getVideoUrl(content), { headers: { Range: 'bytes=0-2' } });
    assert.equal(res.status, 206);
    assert.equal(res.headers.get('content-type'), 'video/mp4');
    assert.equal(await res.text(), BYTES.slice(0, 3));
  };
  const everyone = [visitor(), someGuest, reader];

  await play(admin);
  for (const p of everyone) await rejects(p.api.getVideoUrl(content), 'not_found');
  await admin.api.adminSetVisibility(content.id, 'public');
  for (const p of [...everyone, admin]) await play(p);

  const signed = new URL(await visitor().api.getVideoUrl(content));
  const claims = JSON.parse(Buffer.from(signed.searchParams.get('token')!.split('.')[1], 'base64url').toString());
  assert.ok(claims.exp - Date.now() / 1000 <= 3600 + 5, 'expires within the hour');

  // Even while public, visitors get no storage access of their own, so they cannot make long-lived links.
  for (const p of everyone) {
    const bucket = p.client.storage.from('videos');
    assert.ok((await bucket.createSignedUrl(videoPath, 315360000)).error);
    assert.ok((await bucket.download(videoPath)).error);
    assert.deepEqual((await bucket.list()).data ?? [], []);
  }
  for (const route of ['public/videos', 'videos', 'authenticated/videos']) {
    const res = await fetch(`${url}/storage/v1/object/${route}/${videoPath}`, { headers: { apikey: anonKey } });
    assert.ok(res.status >= 400, route);
  }

  await admin.api.adminSetVisibility(content.id, 'private');
  for (const p of everyone) await rejects(p.api.getVideoUrl(content), 'not_found');
});

test('only admins can upload, replace or delete files', async () => {
  const path = await upload();
  for (const p of [visitor(), someGuest, reader]) {
    const bucket = p.client.storage.from('videos');
    assert.ok((await bucket.upload('intruder.mp4', file(), { contentType: 'video/mp4' })).error);
    assert.ok((await bucket.update(path, file(), { contentType: 'video/mp4' })).error);
    await bucket.remove([path]);
    assert.ok((await bucket.move(path, 'moved.mp4')).error);
    assert.ok((await bucket.createSignedUploadUrl('intruder.mp4')).error);
    await p.client.storage.updateBucket('videos', { public: true });
    assert.ok((await p.client.storage.createBucket('mine')).error);
  }
  assert.equal(await exists(path), true);
  assert.equal(await exists('intruder.mp4'), false);
  assert.equal((await service.storage.getBucket('videos')).data?.public, false);
  await rejects(reader.api.adminUploadVideo(file(), 'a.mp4', () => {}).promise, 'forbidden');
  await rejects(visitor().api.adminUploadVideo(file(), 'a.mp4', () => {}).promise, 'unauthorized');
});

test('file types and size are limited', async () => {
  await rejects(admin.api.adminUploadVideo(file(), 'page.html', () => {}).promise, 'invalid', /MP4/);
  const bucket = admin.client.storage.from('videos');
  assert.ok((await bucket.upload('page.html', new Blob(['<p>']), { contentType: 'text/html' })).error);
  const { data } = await service.storage.getBucket('videos');
  assert.equal(data!.file_size_limit, 500 * 1024 * 1024);
  assert.deepEqual(data!.allowed_mime_types, ['video/mp4', 'video/webm', 'video/quicktime']);
  const tooBig = { size: 500 * 1024 * 1024 + 1 } as Blob;
  await rejects(admin.api.adminUploadVideo(tooBig, 'big.mp4', () => {}).promise, 'invalid', /500 MB/);
});

test('an upload can be cancelled', async () => {
  const listed = async () => (await service.storage.from('videos').list('', { limit: 1000 })).data!.length;
  const files = await listed();
  const handle = admin.api.adminUploadVideo(file(), 'a.mp4', () => {});
  handle.cancel();
  await rejects(handle.promise, 'unknown', /cancelled/);
  assert.equal(await listed(), files);
});

test('replacing or deleting content removes its old file, and files cannot be shared', async () => {
  const [first, second] = [await upload(), await upload()];
  const input = youtubeInput({ source: 'upload', youtubeId: null, videoPath: first });
  const content = await admin.api.adminCreateContent(input);
  track.content(content.id);
  await rejects(admin.api.adminCreateContent(input), 'invalid', /already used/);
  await admin.api.adminUpdateContent(content.id, { videoPath: second });
  assert.deepEqual([await exists(first), await exists(second)], [false, true]);
  await rejects(admin.api.adminUpdateContent(content.id, { source: 'youtube', youtubeId: 'aqz-KE-bpKQ' }), 'invalid');
  assert.equal(await exists(second), true);
  await admin.api.adminDeleteContent(content.id);
  assert.equal(await exists(second), false);
  assert.deepEqual(await stored('content', 'id', content.id), []);
});

test('YouTube items have no video URL', async () => {
  const id = await makeContent();
  const content = await visitor().api.getPublicContent(id);
  assert.deepEqual([content?.source, content?.visibility], ['youtube', 'public']);
  await rejects(visitor().api.getVideoUrl({ id, videoPath: null }), 'invalid');
  await rejects(visitor().api.getVideoUrl({ id, videoPath: 'x.mp4' }), 'not_found');
});
