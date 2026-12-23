// The `api` object as the app uses it.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import type { Content, CurrentUser, Page } from '../src/lib/types';
import { anonKey, cleanUp, guest, makeComment, makeContent, member, rejects, service, stored, track, url, visitor, youtubeInput, type Person } from './helpers';

let admin: Person, author: Person;
before(async () => { [admin, author] = await Promise.all([member('Admin', true), member('Ada')]); });
after(cleanUp);

async function collect<T>(load: (cursor?: string) => Promise<Page<T>>, between?: () => Promise<unknown>) {
  const items: T[] = [];
  let pages = 0;
  let cursor: string | undefined;
  do {
    const page = await load(cursor);
    items.push(...page.items);
    cursor = page.nextCursor ?? undefined;
    pages++;
    if (cursor) await between?.();
  } while (cursor);
  return { items, pages };
}

test('sign up, sign in, sign out and auth changes', async () => {
  const { api } = visitor();
  assert.equal(await api.getCurrentUser(), null);
  const seen: (CurrentUser | null)[] = [];
  const stop = api.onAuthChange((u) => seen.push(u));
  const email = `test-${randomUUID()}@local.test`;
  const password = randomUUID();
  assert.deepEqual(await api.signUp({ email, password, displayName: '  Grace  ' }), { needsEmailConfirmation: false });
  const me = await api.getCurrentUser();
  track.user(me!.id);
  assert.deepEqual(me, { id: me!.id, isGuest: false, isAdmin: false, displayName: 'Grace', email });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(seen.at(-1)?.displayName, 'Grace');
  await api.signOut();
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(seen.at(-1), null);
  stop();
  await rejects(api.signIn({ email, password: 'wrong-password' }), 'unauthorized', /incorrect/);
  await rejects(api.signUp({ email, password, displayName: 'Again' }), 'invalid', /already exists/);
  await rejects(api.signUp({ email: 'x', password, displayName: 'X' }), 'invalid');
  await rejects(api.signUp({ email, password: 'short', displayName: 'X' }), 'invalid', /password/);
  await rejects(api.signUp({ email, password, displayName: ' ' }), 'invalid', /display name/);
});

test('reading does not create a guest; engaging creates exactly one', async () => {
  const id = await makeContent();
  const { api } = visitor();
  await api.listPublicContent();
  await api.listComments(id);
  assert.equal(await api.hasLiked(id), false);
  assert.equal(await api.getCurrentUser(), null);

  await Promise.all([api.setLiked(id, true), api.recordShare(id), api.addComment(id, 'hi')]);
  const me = await api.getCurrentUser();
  track.user(me!.id);
  assert.equal(me!.isGuest, true);
  assert.deepEqual([me!.isAdmin, me!.displayName, me!.email], [false, null, null]);
  assert.equal((await stored('likes', 'content_id', id))[0].user_id, me!.id);
  assert.equal((await stored('comments', 'content_id', id))[0].author_id, me!.id);
  const [comment] = (await api.listComments(id)).items;
  assert.deepEqual([comment.authorName, comment.isGuest, comment.isMine], ['Anonymous', true, true]);
});

test('author names come from the database', async () => {
  const id = await makeContent();
  await author.client.auth.updateUser({ data: { display_name: 'Someone Else' } });
  const comment = await author.api.addComment(id, '  hello  ');
  assert.deepEqual([comment.authorName, comment.isGuest, comment.isMine, comment.body], ['Ada', false, true, 'hello']);
  const extra = await author.client.rpc('add_comment', { p_content_id: id, p_body: 'x', p_author_name: 'Boss' });
  assert.equal(extra.error?.code, 'PGRST202');
});

test('admin creates, edits, publishes, hides and deletes', async () => {
  const draft = await admin.api.adminCreateContent(youtubeInput({ title: '  Draft ', visibility: 'private', synopsis: '', transcript: '' }));
  track.content(draft.id);
  assert.deepEqual([draft.title, draft.visibility, draft.publishedAt, draft.likeCount], ['Draft', 'private', null, 0]);
  await rejects(admin.api.adminSetVisibility(draft.id, 'public'), 'invalid', /synopsis/);
  const edited = await admin.api.adminUpdateContent(draft.id, { synopsis: 'S', transcript: 'T' });
  assert.deepEqual([edited.title, edited.synopsis], ['Draft', 'S']);
  const live = await admin.api.adminSetVisibility(draft.id, 'public');
  assert.ok(live.publishedAt);
  assert.equal((await visitor().api.getPublicContent(draft.id))?.id, draft.id);
  const hidden = await admin.api.adminSetVisibility(draft.id, 'private');
  assert.equal(hidden.publishedAt, live.publishedAt);
  assert.equal(await visitor().api.getPublicContent(draft.id), null);
  await rejects(admin.api.adminCreateContent(youtubeInput({ youtubeId: 'bad' })), 'invalid', /YouTube/);
  await admin.api.adminDeleteContent(draft.id);
  assert.equal(await admin.api.adminGetContent(draft.id), null);
  await rejects(admin.api.adminDeleteContent(draft.id), 'not_found');
});

test('public methods hide private content even from an admin', async () => {
  const id = await makeContent({ visibility: 'private' });
  await makeComment(id, author);
  assert.equal(await admin.api.getPublicContent(id), null);
  assert.equal((await admin.api.adminGetContent(id))?.id, id);
  await rejects(admin.api.listComments(id), 'not_found');
  await rejects(admin.api.setLiked(id, true), 'not_found');
  await rejects(admin.api.addComment(id, 'x'), 'not_found');
  await rejects(admin.api.recordShare(id), 'not_found');
  const { items } = await collect((c) => admin.api.listPublicContent(c));
  assert.ok(items.length > 0 && items.every((i) => i.visibility === 'public'));
});

test('admin methods refuse everyone else', async () => {
  const id = await makeContent();
  const commentId = await makeComment(id, author);
  const someGuest = await guest();
  for (const [api, code] of [[visitor().api, 'unauthorized'], [someGuest.api, 'forbidden'], [author.api, 'forbidden']] as const) {
    await rejects(api.adminListContent(), code);
    await rejects(api.adminGetContent(id), code);
    await rejects(api.adminCreateContent(youtubeInput()), code);
    await rejects(api.adminUpdateContent(id, { title: 'x' }), code);
    await rejects(api.adminSetVisibility(id, 'private'), code);
    await rejects(api.adminDeleteContent(id), code);
    await rejects(api.adminListReported(), 'forbidden');
    await rejects(api.adminSetCommentHidden(commentId, true), 'forbidden');
    await rejects(api.adminDismissReports(commentId), 'forbidden');
    await rejects(api.adminBanCommentAuthor(commentId), 'forbidden');
  }
});

test('content pages are stable when times are equal and items are added meanwhile', async () => {
  const time = '2002-02-02T02:02:02.123456+00:00';
  const { data, error } = await service.from('content').insert(Array.from({ length: 45 }, (_, i) => ({
    title: `Page ${i}`, synopsis: 's', transcript: 't', source: 'youtube', youtube_id: 'aqz-KE-bpKQ',
    visibility: 'public', created_at: time, published_at: time,
  }))).select('id');
  assert.ifError(error);
  const ids = data!.map((r) => r.id as string);
  ids.forEach(track.content);
  for (const load of [(c?: string) => visitor().api.listPublicContent(c), (c?: string) => admin.api.adminListContent(c)]) {
    const { items, pages } = await collect<Content>(load, () => makeContent());
    const mine = items.map((i) => i.id).filter((i) => ids.includes(i));
    assert.ok(pages >= 3);
    assert.equal(new Set(items.map((i) => i.id)).size, items.length, 'no duplicates');
    assert.deepEqual([...mine].sort(), [...ids].sort(), 'nothing skipped');
    assert.deepEqual(mine, [...mine].sort().reverse(), 'ordered by ID within one time');
  }
  await rejects(visitor().api.listPublicContent('1,visibility.eq.private'), 'invalid');
  await rejects(visitor().api.listPublicContent(`2002-02-02T02:02:02+00:00|${ids[0]}),or(id.neq.0`), 'invalid');
});

test('comment pages are stable', async () => {
  const id = await makeContent();
  const { error } = await service.from('comments').insert(Array.from({ length: 45 }, (_, i) => ({
    content_id: id, author_id: author.id, author_name: 'Ada', is_guest: false, body: `c${i}`, created_at: '2002-02-02T02:02:02.5+00:00',
  })));
  assert.ifError(error);
  const { items, pages } = await collect((c) => visitor().api.listComments(id, c), () => makeComment(id, author));
  assert.equal(pages, 3);
  assert.equal(new Set(items.map((i) => i.id)).size, 45);
  assert.equal(items.length, 45);
});

test('malformed IDs give clean errors', async () => {
  assert.equal(await visitor().api.getPublicContent('nope'), null);
  await rejects(visitor().api.listComments('nope'), 'invalid');
  await rejects(author.api.setLiked('nope', true), 'invalid');
});

test('an unreachable server is reported as a network error', async () => {
  const { createClient } = await import('@supabase/supabase-js');
  const { createApi } = await import('../src/lib/api/create-api');
  const client = createClient('http://127.0.0.1:9', 'x', { auth: { persistSession: false } });
  await rejects(createApi(() => client, () => ({ url: '', key: '' })).listComments(randomUUID()), 'network');
});

test('sign-in options come from the server', async () => {
  const { external } = await (await fetch(`${url}/auth/v1/settings`, { headers: { apikey: anonKey } })).json();
  assert.equal(typeof external.google, 'boolean');
  assert.deepEqual(await visitor().api.getSignInOptions(), { google: external.google });
});

test('Google sign-in only returns to a page inside the app', async (t) => {
  const { api } = visitor();
  await rejects(api.signInWithGoogle('/watch/1'), 'invalid', /mobile app/);

  // A stand-in for the browser. Google is reported as on; nothing is sent to it.
  const realFetch = globalThis.fetch;
  let google = true;
  const visited: string[] = [];
  Object.assign(globalThis, {
    document: {},
    window: { document: {}, location: { origin: 'http://localhost:8081', href: 'http://localhost:8081/login', assign: (to: string) => visited.push(to) } },
    fetch: async () => Response.json({ external: { google } }),
  });
  t.after(() => {
    globalThis.fetch = realFetch;
    delete (globalThis as any).document;
    delete (globalThis as any).window;
  });

  for (const next of ['//evil.test', '/\\evil.test', '\\\\evil.test', 'https://evil.test', 'evil.test', '', 'javascript:alert(1)',
    '/\t/evil.test', '/\n/evil.test', '/a\u0000', '/a//evil.test', ' /a']) {
    await rejects(api.signInWithGoogle(next), 'invalid', /cannot be opened/);
  }
  assert.deepEqual(visited, []);

  await api.signInWithGoogle('/watch/1?tab=a&b=//x#c');
  const target = new URL(visited[0]);
  assert.equal(target.origin + target.pathname, `${url}/auth/v1/authorize`);
  assert.equal(target.searchParams.get('provider'), 'google');
  assert.equal(target.searchParams.get('code_challenge_method'), 's256');
  assert.equal(target.searchParams.get('redirect_to'),
    `http://localhost:8081/login?next=${encodeURIComponent('/watch/1?tab=a&b=//x#c')}`);

  google = false;
  await rejects(api.signInWithGoogle('/'), 'invalid', /not available right now/);
  assert.equal(visited.length, 1);
});
