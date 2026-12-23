// What each kind of caller can do when talking to the server directly, without going through `api`.
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import { anonKey, cleanUp, guest, makeComment, makeContent, member, service, stored, track, url, visitor, type Person } from './helpers';

type Caller = Pick<Person, 'client' | 'api'>;
let callers: Record<string, Caller>;
let admin: Person, author: Person, other: Person, visitingGuest: Person;
let publicId: string, privateId: string, publicComment: string, privateComment: string;

before(async () => {
  [admin, author, other, visitingGuest] = await Promise.all([
    member('Admin', true), member('Author'), member('Other'), guest(),
  ]);
  callers = { visitor: visitor(), guest: visitingGuest, member: author, 'other member': other };
  [publicId, privateId] = await Promise.all([makeContent(), makeContent({ visibility: 'private' })]);
  [publicComment, privateComment] = await Promise.all([makeComment(publicId, author), makeComment(privateId, author)]);
});
after(cleanUp);

const each = (name: string, run: (caller: Caller, who: string) => Promise<void>) =>
  test(name, async (t) => {
    for (const [who, caller] of Object.entries(callers)) await t.test(who, () => run(caller, who));
  });

describe('non-admins', () => {
  each('see public content but not private content, even by ID', async ({ client }) => {
    const { data, error } = await client.from('content').select('id, visibility').in('id', [publicId, privateId]);
    assert.ifError(error);
    assert.deepEqual(data, [{ id: publicId, visibility: 'public' }]);
    const all = await client.from('content').select('visibility').eq('visibility', 'private');
    assert.deepEqual(all.data, []);
  });

  each('cannot add, change or delete content', async ({ client }) => {
    const row = { title: 'x', source: 'youtube', youtube_id: 'aqz-KE-bpKQ' };
    assert.equal((await client.from('content').insert(row)).error?.code, '42501');
    for (const id of [publicId, privateId]) {
      const [original] = await stored('content', 'id', id);
      await client.from('content').update({ title: 'hacked' }).eq('id', id);
      await client.from('content').update({ visibility: 'public', synopsis: 's' }).eq('id', id);
      await client.from('content').delete().eq('id', id);
      assert.deepEqual(await stored('content', 'id', id), [original]);
    }
  });

  each('cannot touch the other tables', async ({ client }, who) => {
    for (const table of ['likes', 'comments', 'comment_reports', 'blocks', 'blocked_words']) {
      assert.equal((await client.from(table).select('*')).error?.code, '42501', `${who} read ${table}`);
      assert.equal((await client.from(table).insert({})).error?.code, '42501', `${who} insert ${table}`);
      const column = { likes: 'user_id', comments: 'id', comment_reports: 'comment_id', blocks: 'blocker_id', blocked_words: 'word' }[table]!;
      assert.equal((await client.from(table).update({ [column]: author.id }).eq(column, author.id)).error?.code, '42501');
      assert.equal((await client.from(table).delete().eq(column, author.id)).error?.code, '42501');
    }
  });

  each('cannot use the admin functions', async ({ client }) => {
    const calls = [
      client.rpc('admin_list_reported'),
      client.rpc('admin_set_comment_hidden', { p_comment_id: publicComment, p_hidden: true }),
      client.rpc('admin_dismiss_reports', { p_comment_id: publicComment }),
      client.rpc('admin_ban_comment_author', { p_comment_id: publicComment }),
    ];
    for (const { error } of await Promise.all(calls)) assert.ok(['42501', 'PT403'].includes(error?.code ?? ''), JSON.stringify(error));
    assert.equal((await stored('comments', 'id', publicComment))[0].hidden, false);
    assert.equal((await stored('profiles', 'id', author.id))[0].is_banned, false);
  });

  each('cannot reach the internal schema', async ({ client }) => {
    assert.ok((await client.schema('private').rpc('is_admin')).error);
    assert.ok((await client.schema('private').from('rate_limits').select('*')).error);
    assert.ok((await client.rpc('fail', { code: 'x', message: 'x' })).error);
  });

  each('get the same "not found" for private and missing items', async ({ client }, who) => {
    const missing = '99999999-9999-4999-8999-999999999999';
    const pairs: [string, (id: string) => Record<string, unknown>, string][] = [
      ['list_comments', (id) => ({ p_content_id: id }), privateId],
      ['set_liked', (id) => ({ p_content_id: id, p_liked: true }), privateId],
      ['record_share', (id) => ({ p_content_id: id }), privateId],
      ['add_comment', (id) => ({ p_content_id: id, p_body: 'hello' }), privateId],
      ['report_comment', (id) => ({ p_comment_id: id, p_reason: 'spam' }), privateComment],
      ['block_comment_author', (id) => ({ p_comment_id: id }), privateComment],
    ];
    for (const [name, args, id] of pairs) {
      const hiddenItem = await client.rpc(name, args(id));
      const missingItem = await client.rpc(name, args(missing));
      assert.ok(hiddenItem.error, `${who} ${name}`);
      assert.deepEqual(hiddenItem.error, missingItem.error);
      const expected = who === 'visitor' && name !== 'list_comments' ? '42501' : 'PT404';
      assert.equal(hiddenItem.error?.code, expected, name);
    }
    assert.equal((await client.rpc('has_liked', { p_content_id: privateId })).data, false);
    const [row] = await stored('content', 'id', privateId);
    assert.deepEqual([row.like_count, row.share_count, row.comment_count], [0, 0, 1]);
  });

  each('never receive an author ID with comments', async ({ client }) => {
    const { data, error } = await client.rpc('list_comments', { p_content_id: publicId });
    assert.ifError(error);
    assert.equal(data.length, 1);
    assert.deepEqual(Object.keys(data[0]).sort(),
      ['author_name', 'body', 'content_id', 'created_at', 'hidden', 'id', 'is_guest', 'is_mine']);
    assert.ok(!JSON.stringify(data).includes(author.id));
    assert.equal(data[0].is_mine, client === author.client);
  });
});

test('nobody can change profile flags, and only their own profile is readable', async () => {
  assert.equal((await visitor().client.from('profiles').select('id')).error?.code, '42501');
  for (const person of [author, visitingGuest]) {
    const { data } = await person.client.from('profiles').select('id, is_admin');
    assert.deepEqual(data, [{ id: person.id, is_admin: false }]);
    assert.equal((await person.client.from('profiles').select('is_banned')).error?.code, '42501');
    for (const change of [{ is_admin: true }, { is_banned: false }, { display_name: 'New' }]) {
      assert.equal((await person.client.from('profiles').update(change).eq('id', person.id)).error?.code, '42501');
    }
    assert.equal((await person.client.from('profiles').upsert({ id: person.id, is_admin: true })).error?.code, '42501');
    assert.equal((await person.client.from('profiles').delete().eq('id', person.id)).error?.code, '42501');
    // Metadata is the one thing people can edit about themselves; it must not grant anything.
    await person.client.auth.updateUser({ data: { is_admin: true, role: 'admin', display_name: 'Changed' } });
    assert.equal((await stored('profiles', 'id', person.id))[0].is_admin, false);
  }
  assert.equal((await admin.client.from('profiles').update({ is_admin: true }).eq('id', author.id)).error?.code, '42501');
  assert.deepEqual((await admin.client.from('profiles').select('id')).data, [{ id: admin.id }]);
});

test('sign-up cannot request admin rights through metadata', async () => {
  const { data, error } = await service.auth.admin.createUser({
    email: `test-${crypto.randomUUID()}@local.test`, password: crypto.randomUUID(), email_confirm: true,
    user_metadata: { display_name: ' \n ', is_admin: true },
  });
  assert.ifError(error);
  const [profile] = await stored('profiles', 'id', data.user!.id);
  assert.equal(profile.is_admin, false);
  assert.equal(profile.display_name, 'Member');
  assert.ifError((await service.auth.admin.deleteUser(data.user!.id)).error);
});

test('names from Google are used safely, and its metadata grants nothing', async () => {
  // The shape Google sends. Only the server can create such an account here, as there is no Google sign-in in tests.
  const cases: [Record<string, unknown>, string][] = [
    [{ full_name: ' Ada\n Lovelace ', name: 'Other' }, 'Ada Lovelace'],
    [{ name: 'Grace Hopper' }, 'Grace Hopper'],
    [{ display_name: 'Chosen', full_name: 'Full' }, 'Chosen'],
    [{ full_name: 'x'.repeat(80) }, 'x'.repeat(50)],
    [{ full_name: 'Seed Phrase', name: 'Real Name' }, 'Real Name'],
    [{ full_name: 'seed phrase' }, 'Member'],
    [{ full_name: ' ', name: '' }, 'Member'],
    [{}, 'Member'],
  ];
  for (const [names, expected] of cases) {
    const email = `test-${crypto.randomUUID()}@local.test`;
    const { data, error } = await service.auth.admin.createUser({
      email, email_confirm: true,
      user_metadata: { ...names, email, is_admin: true, is_banned: false, is_anonymous: true, role: 'service_role' },
    });
    assert.ifError(error);
    track.user(data.user!.id);
    assert.equal(data.user!.is_anonymous, false);
    const [profile] = await stored('profiles', 'id', data.user!.id);
    assert.deepEqual([profile.display_name, profile.is_admin, profile.is_banned], [expected, false, false]);
  }
});

test('nobody, not even an admin, can write counters or dates', async () => {
  const columns = { like_count: 99, share_count: 99, comment_count: 99, created_at: '2001-01-01', published_at: '2001-01-01', id: privateId };
  for (const { client } of [author, admin]) {
    for (const [column, value] of Object.entries(columns)) {
      assert.equal((await client.from('content').update({ [column]: value }).eq('id', publicId)).error?.code, '42501', column);
      const insert = { title: 'x', source: 'youtube', youtube_id: 'aqz-KE-bpKQ', [column]: value };
      assert.equal((await client.from('content').insert(insert)).error?.code, '42501', column);
    }
  }
});

test('a forged or altered token is refused', async () => {
  const { data } = await author.client.auth.getSession();
  const [head, , signature] = data.session!.access_token.split('.');
  const claims = Buffer.from(JSON.stringify({ sub: admin.id, role: 'service_role', aud: 'authenticated', exp: 4102444800 })).toString('base64url');
  const res = await fetch(`${url}/rest/v1/content?select=id&id=eq.${privateId}`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${head}.${claims}.${signature}` },
  });
  assert.equal(res.status, 401);
});

test('database constraints hold for admins too', async () => {
  const ok = { title: 'x', synopsis: 's', transcript: 't', source: 'youtube', youtube_id: 'aqz-KE-bpKQ', visibility: 'private' };
  const bad: [string, Record<string, unknown>][] = [
    ['blank title', { title: '   ' }], ['long title', { title: 'x'.repeat(201) }],
    ['bad YouTube ID', { youtube_id: 'nope' }], ['no YouTube ID', { youtube_id: null }],
    ['both videos', { video_path: 'a.mp4' }], ['upload with YouTube ID', { source: 'upload' }],
    ['upload without file', { source: 'upload', youtube_id: null }],
    ['unknown source', { source: 'vimeo' }], ['unknown visibility', { visibility: 'secret' }],
    ['public without synopsis', { visibility: 'public', synopsis: ' ' }],
    ['public without transcript', { visibility: 'public', transcript: '' }],
  ];
  for (const [name, change] of bad) {
    const { error } = await admin.client.from('content').insert({ ...ok, ...change });
    assert.equal(error?.code, '23514', name);
  }
});
