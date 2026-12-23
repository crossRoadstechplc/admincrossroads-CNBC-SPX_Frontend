/// <reference types="node" />
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';

import { createApi } from '../src/lib/api/create-api';
import type { Api, ApiErrorCode, ContentInput } from '../src/lib/types';

// Keys are read from the running local stack, so the service key is never written to disk.
const status = JSON.parse(execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
export const url: string = status.API_URL;
export const anonKey: string = status.ANON_KEY;
assert.equal(new URL(url).hostname, '127.0.0.1', 'These tests only run against the local stack.');

const newClient = (key: string) =>
  createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false, flowType: 'pkce' } });

/** Bypasses every rule. Only for preparing data, checking stored values and cleaning up. */
export const service = newClient(status.SERVICE_ROLE_KEY);

export interface Person {
  id: string;
  email: string;
  password: string;
  name: string;
  client: SupabaseClient;
  api: Api;
}

const userIds: string[] = [];
const contentIds: string[] = [];
export const track = { user: (id: string) => userIds.push(id), content: (id: string) => contentIds.push(id) };

/** A caller with no session at all. */
export function visitor(): Pick<Person, 'client' | 'api'> {
  const client = newClient(anonKey);
  return { client, api: createApi(() => client, () => ({ url, key: anonKey })) };
}

export async function guest(): Promise<Person> {
  const v = visitor();
  const { data, error } = await v.client.auth.signInAnonymously();
  assert.ifError(error);
  track.user(data.user!.id);
  return { ...v, id: data.user!.id, email: '', password: '', name: 'Anonymous' };
}

export async function member(name: string, isAdmin = false): Promise<Person> {
  const email = `test-${randomUUID()}@local.test`;
  const password = randomUUID();
  const { data, error } = await service.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { display_name: name },
  });
  assert.ifError(error);
  track.user(data.user!.id);
  if (isAdmin) {
    const { error: e } = await service.from('profiles').update({ is_admin: true }).eq('id', data.user!.id);
    assert.ifError(e);
  }
  const v = visitor();
  await v.api.signIn({ email, password });
  return { ...v, id: data.user!.id, email, password, name };
}

export const youtubeInput = (over: Partial<ContentInput> = {}): ContentInput => ({
  title: 'Test item', caption: 'c', synopsis: 's', transcript: 't',
  source: 'youtube', youtubeId: 'aqz-KE-bpKQ', videoPath: null, visibility: 'public', ...over,
});

export async function makeContent(over: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await service.from('content').insert({
    title: 'Test item', synopsis: 's', transcript: 't', source: 'youtube',
    youtube_id: 'aqz-KE-bpKQ', visibility: 'public', ...over,
  }).select('id').single();
  assert.ifError(error);
  track.content(data!.id);
  return data!.id;
}

export async function makeComment(contentId: string, author: Person, over: Record<string, unknown> = {}): Promise<string> {
  const { data, error } = await service.from('comments').insert({
    content_id: contentId, author_id: author.id, author_name: author.name, is_guest: false, body: 'Test comment', ...over,
  }).select('id').single();
  assert.ifError(error);
  return data!.id;
}

export async function stored(table: string, column: string, value: string): Promise<any[]> {
  const { data, error } = await service.from(table).select('*').eq(column, value);
  assert.ifError(error);
  return data!;
}

export const rejects = (promise: Promise<unknown>, code: ApiErrorCode, message?: RegExp) =>
  assert.rejects(promise, (e: any) => {
    assert.equal(e.name, 'ApiError', String(e));
    assert.equal(e.code, code, e.message);
    if (message) assert.match(e.message, message);
    return true;
  });

/** Removes only what this test file created. */
export async function cleanUp() {
  for (const id of contentIds) assert.ifError((await service.from('content').delete().eq('id', id)).error);
  for (const id of userIds) assert.ifError((await service.auth.admin.deleteUser(id)).error);
}
