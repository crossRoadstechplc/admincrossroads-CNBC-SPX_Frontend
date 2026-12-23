import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { cleanUp, guest, makeComment, makeContent, member, rejects, service, stored, visitor, type Person } from './helpers';

let admin: Person, author: Person, reader: Person;
before(async () => { [admin, author, reader] = await Promise.all([member('Admin', true), member('Author'), member('Reader')]); });
after(cleanUp);

const counts = async (id: string) => {
  const [r] = await stored('content', 'id', id);
  return { likes: r.like_count, shares: r.share_count, comments: r.comment_count };
};

test('counters stay exact under concurrent likes, comments and shares', async () => {
  const id = await makeContent();
  const people = await Promise.all(Array.from({ length: 12 }, (_, i) => member(`Fan ${i}`)));
  // Everyone likes four times at once; only one like each may count.
  await Promise.all(people.flatMap((p) => Array.from({ length: 4 }, () => p.api.setLiked(id, true))));
  assert.equal((await counts(id)).likes, 12);
  assert.equal((await stored('likes', 'content_id', id)).length, 12);

  await Promise.all([
    ...people.slice(0, 5).flatMap((p) => [p.api.setLiked(id, false), p.api.setLiked(id, false)]),
    ...people.map((p) => p.api.addComment(id, 'hello')),
    ...people.map((p) => p.api.recordShare(id)),
  ]);
  assert.deepEqual(await counts(id), { likes: 7, shares: 12, comments: 12 });
  assert.equal(await people[0].api.hasLiked(id), false);
  assert.equal(await people[11].api.hasLiked(id), true);
  assert.deepEqual(await people[11].api.setLiked(id, true), { liked: true, likeCount: 7 });

  // Mixed likes and unlikes: whatever wins, the counter matches the rows.
  await Promise.all(people.flatMap((p) => [p.api.setLiked(id, true), p.api.setLiked(id, false), p.api.setLiked(id, true)]));
  assert.equal((await counts(id)).likes, (await stored('likes', 'content_id', id)).length);

  // Deleting an account takes its like and comment with it.
  const before = await counts(id);
  const had = (await stored('likes', 'content_id', id)).some((l) => l.user_id === people[11].id) ? 1 : 0;
  assert.ifError((await service.from('profiles').delete().eq('id', people[11].id)).error);
  assert.deepEqual(await counts(id), { ...before, likes: before.likes - had, comments: before.comments - 1 });
});

test('comments, shares and likes are rate limited, also when sent at once', async () => {
  const id = await makeContent();
  const [a, b] = await Promise.all([member('Fast'), member('Slow')]);
  const tally = async (calls: Promise<unknown>[]) => {
    const results = await Promise.allSettled(calls);
    for (const r of results) if (r.status === 'rejected') assert.equal(r.reason.code, 'rate_limited', r.reason.message);
    return results.filter((r) => r.status === 'fulfilled').length;
  };
  assert.equal(await tally(Array.from({ length: 9 }, () => a.api.addComment(id, 'again'))), 5);
  assert.equal(await tally(Array.from({ length: 14 }, () => a.api.recordShare(id))), 10);
  assert.equal(await tally(Array.from({ length: 65 }, () => a.api.setLiked(id, true))), 60);
  assert.deepEqual(await counts(id), { likes: 1, shares: 10, comments: 5 });

  // Deleting a comment does not give the allowance back, and other people are unaffected.
  await a.api.deleteOwnComment((await a.api.listComments(id)).items[0].id);
  await rejects(a.api.addComment(id, 'more'), 'rate_limited');
  await b.api.addComment(id, 'fine');

  const ids = await Promise.all(Array.from({ length: 12 }, () => makeComment(id, author)));
  assert.equal(await tally(ids.map((c) => b.api.reportComment(c, 'spam'))), 10);
});

test('comment length and blocked words', async () => {
  const id = await makeContent();
  const p = await member('Writer');
  await rejects(p.api.addComment(id, ' \n\t '), 'invalid');
  await rejects(p.api.addComment(id, 'x'.repeat(2001)), 'invalid');
  await rejects(p.api.addComment(id, 'Please send your SEED PHRASE now'), 'blocked');
  assert.equal((await p.api.addComment(id, ` ${'x'.repeat(2000)} `)).body.length, 2000);
  assert.equal((await p.api.addComment(id, 'The town of Scunthorpe')).body, 'The town of Scunthorpe');
  assert.equal((await counts(id)).comments, 2);
});

test('people can delete only their own comments', async () => {
  const id = await makeContent();
  const commentId = await makeComment(id, author);
  const someGuest = await guest();
  for (const p of [reader, someGuest, admin]) await rejects(p.api.deleteOwnComment(commentId), 'not_found');
  assert.equal((await visitor().client.rpc('delete_own_comment', { p_comment_id: commentId })).error?.code, '42501');
  assert.equal((await counts(id)).comments, 1);
  await author.api.deleteOwnComment(commentId);
  assert.equal((await counts(id)).comments, 0);
});

test('hidden comments disappear for everyone and can be restored', async () => {
  const id = await makeContent();
  const commentId = await makeComment(id, author);
  await admin.api.adminSetCommentHidden(commentId, true);
  assert.equal((await counts(id)).comments, 0);
  for (const api of [visitor().api, author.api, reader.api, admin.api]) assert.deepEqual((await api.listComments(id)).items, []);
  await rejects(reader.api.reportComment(commentId, 'spam'), 'not_found');
  await rejects(reader.api.blockCommentAuthor(commentId), 'not_found');
  await admin.api.adminSetCommentHidden(commentId, true);
  await admin.api.adminSetCommentHidden(commentId, false);
  assert.equal((await counts(id)).comments, 1);
  assert.equal((await reader.api.listComments(id)).items.length, 1);
});

test('reports reach admins once per person and can be dismissed', async () => {
  const id = await makeContent({ title: 'Reported item' });
  const commentId = await makeComment(id, author);
  const someGuest = await guest();
  await reader.api.reportComment(commentId, ' spam ');
  await reader.api.reportComment(commentId, 'spam again');
  await someGuest.api.reportComment(commentId, 'rude');
  await rejects(reader.api.reportComment(commentId, ' '), 'invalid');
  const find = async () => (await admin.api.adminListReported()).items.find((r) => r.id === commentId);
  const report = await find();
  assert.deepEqual([report?.reportCount, report?.reasons, report?.contentTitle], [2, ['rude', 'spam'], 'Reported item']);
  assert.ok(!JSON.stringify(report).includes(author.id) && !JSON.stringify(report).includes(reader.id));
  await admin.api.adminDismissReports(commentId);
  assert.equal(await find(), undefined);
  await reader.api.reportComment(commentId, 'still');
  assert.equal(await find(), undefined);
});

test('blocking hides an author only from the person who blocked them', async () => {
  const id = await makeContent();
  const mine = await makeComment(id, author);
  await makeComment(id, author);
  const others = await makeComment(id, reader);
  const blocker = await guest();
  const { data, error } = await blocker.client.rpc('block_comment_author', { p_comment_id: mine });
  assert.ifError(error);
  assert.equal(data, null);
  assert.deepEqual((await blocker.api.listComments(id)).items.map((c) => c.id), [others]);
  assert.equal((await reader.api.listComments(id)).items.length, 3);
  assert.equal((await visitor().api.listComments(id)).items.length, 3);
  await rejects(author.api.blockCommentAuthor(mine), 'invalid');
});

test('banned authors cannot comment anywhere, members and guests alike', async () => {
  const [first, second] = await Promise.all([makeContent(), makeContent()]);
  for (const target of await Promise.all([member('Troll'), guest()])) {
    const comment = await target.api.addComment(first, 'hello');
    await admin.api.adminBanCommentAuthor(comment.id);
    for (const id of [first, second]) await rejects(target.api.addComment(id, 'back'), 'blocked', /no longer comment/);
    assert.equal((await target.client.rpc('add_comment', { p_content_id: second, p_body: 'x' })).error?.code, 'PT403');
  }
  await reader.api.addComment(second, 'I can still comment');
  const own = await admin.api.addComment(first, 'admin here');
  await rejects(admin.api.adminBanCommentAuthor(own.id), 'invalid');
});
