// The new `api` object against the real server (server/test/serve.ts, with its own throwaway database).
//   node --experimental-transform-types --no-warnings --import ./tests/register.mjs --test src/lib/api-http/test/api-http.test.mjs
// Needs Docker, and nothing else using the container name cnbc-spx-test-db.
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { after, before, test } from 'node:test';

import { createApi } from '../create-api';

// Not 4100, where the preview runs (server/test/preview.ts).
const URL_ = 'http://localhost:4110';
const DATABASE = 'postgresql://postgres:test@127.0.0.1:55432/postgres';
let server;
before(async () => {
  server = spawn(process.execPath, ['test/serve.ts', '4110', 'cookie'], { cwd: 'server', stdio: ['pipe', 'pipe', 'inherit'] });
  await new Promise((resolve, reject) => {
    server.stdout.on('data', (d) => String(d).includes('ready') && resolve());
    server.on('exit', () => reject(new Error('The test server stopped.')));
  });
});
after(async () => {
  const gone = new Promise((resolve) => server.on('exit', resolve));
  server.stdin.end();
  await gone;
});

/** One device. Like the mobile app: no document, a token, no cookies. */
function device(url = URL_) {
  let token = null;
  const store = {
    get: async () => token, set: async (t) => { token = t; }, announce() {}, subscribe: () => () => {},
  };
  return Object.assign(createApi(() => url, store), { token: () => token });
}
async function member(displayName, admin = false) {
  const api = device();
  const email = `test-${randomUUID()}@local.test`;
  await api.signUp({ email, password: randomUUID(), displayName });
  if (admin) {
    execFileSync(process.execPath, ['src/make-admin.ts', email, '--unverified'], { cwd: 'server', env: { ...process.env, DATABASE_URL: DATABASE } });
  }
  return api;
}
const rejects = (promise, code, message = /./) =>
  assert.rejects(promise, (e) => e.name === 'ApiError' && e.code === code && message.test(e.message) || assert.fail(`${e.code}: ${e.message}`));
const input = (over = {}) => ({
  title: 'T', caption: 'c', synopsis: 's', transcript: 't', source: 'youtube', youtubeId: 'aqz-KE-bpKQ', videoPath: null, visibility: 'public', ...over });
const CONTENT = ['caption', 'commentCount', 'createdAt', 'id', 'isSample', 'likeCount', 'publishedAt', 'shareCount', 'source', 'synopsis', 'title',
  'topic', 'transcript', 'videoPath', 'viewCount', 'visibility', 'youtubeId'];

test('sessions and auth changes', async () => {
  const api = device();
  const seen = [];
  const stop = api.onAuthChange((u) => seen.push(u));
  assert.equal(await api.getCurrentUser(), null);
  const email = `test-${randomUUID()}@local.test`;
  assert.deepEqual(await api.signUp({ email, password: 'long-enough-1', displayName: ' Grace ' }), { needsEmailConfirmation: false });
  const me = await api.getCurrentUser();
  assert.deepEqual(me, { id: me.id, isGuest: false, isAdmin: false, isSuperAdmin: false, displayName: 'Grace', email });
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(seen.at(-1).displayName, 'Grace');
  await api.signOut();
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(seen.at(-1), null);
  assert.equal(api.token(), null);
  stop();
  await rejects(api.signIn({ email, password: 'wrong-password' }), 'unauthorized', /incorrect/);
  await api.signIn({ email, password: 'long-enough-1' });
  assert.equal((await api.getCurrentUser()).id, me.id);
  assert.equal(seen.length, 2);
  assert.deepEqual(await api.getSignInOptions(), { google: true });
  await rejects(api.signInWithGoogle('//evil.test'), 'invalid', /cannot be opened/);
  await rejects(api.signInWithGoogle('/watch/1'), 'invalid', /mobile app/);
});

test('every content, engagement and moderation method', async () => {
  const [admin, author, reader] = await Promise.all([member('Admin', true), member('Ada'), member('Reader')]);
  const visitor = device();
  assert.equal((await admin.getCurrentUser()).isAdmin, true);
  const item = await admin.adminCreateContent(input({ visibility: 'private' }));
  assert.deepEqual(Object.keys(item).sort(), CONTENT);
  assert.equal(await visitor.getPublicContent(item.id), null);
  assert.equal(await visitor.getPublicContent('nope'), null);
  assert.equal((await admin.adminGetContent(item.id)).id, item.id);
  assert.equal((await admin.adminSetVisibility(item.id, 'public')).visibility, 'public');
  assert.equal((await admin.adminUpdateContent(item.id, { title: 'New' })).title, 'New');
  assert.equal((await visitor.getPublicContent(item.id)).title, 'New');
  for (let i = 0; i < 21; i++) await admin.adminCreateContent(input());
  const first = await visitor.listPublicContent();
  const second = await visitor.listPublicContent(first.nextCursor);
  assert.deepEqual([first.items.length, second.items.length, second.nextCursor], [20, 2, null]);
  assert.equal((await admin.adminListContent()).items.length, 20);

  assert.equal(await visitor.hasLiked(item.id), false);
  await rejects(visitor.setLiked(item.id, true), 'unauthorized');
  await rejects(visitor.addComment(item.id, 'x'), 'unauthorized');
  assert.deepEqual(await visitor.recordShare(item.id), { shareCount: 1 });
  assert.equal(await visitor.recordView(item.id), undefined);
  assert.equal((await visitor.getPublicContent(item.id)).viewCount, 1);
  assert.equal(visitor.token(), null);
  assert.deepEqual(await reader.setLiked(item.id, true), { liked: true, likeCount: 1 });
  assert.equal(await reader.hasLiked(item.id), true);
  const comment = await author.addComment(item.id, ' hi ');
  assert.deepEqual([comment.body, comment.authorName, comment.isMine, comment.isGuest], ['hi', 'Ada', true, false]);
  assert.deepEqual((await author.listComments(item.id)).items, [comment]);
  assert.equal(await reader.reportComment(comment.id, 'spam'), undefined);
  assert.deepEqual((await admin.adminListReported()).items.map((r) => [r.id, r.reportCount, r.reasons, r.contentTitle, r.contentType]),
    [[comment.id, 1, ['spam'], 'New', 'video']]);
  await admin.adminSetCommentHidden(comment.id, true);
  assert.deepEqual((await visitor.listComments(item.id)).items, []);
  await admin.adminSetCommentHidden(comment.id, false);
  await admin.adminDismissReports(comment.id);
  assert.deepEqual((await admin.adminListReported()).items, []);
  await reader.blockCommentAuthor(comment.id);
  assert.deepEqual((await reader.listComments(item.id)).items, []);
  await admin.adminBanCommentAuthor(comment.id);
  await rejects(author.addComment(item.id, 'again'), 'blocked');
  await author.deleteOwnComment(comment.id);
  await rejects(admin.getVideoUrl({ id: item.id, videoPath: null }), 'invalid');
  await rejects(admin.getVideoUrl({ id: item.id, videoPath: 'x' }), 'not_found');
  await rejects(reader.adminListContent(), 'forbidden');
  await rejects(visitor.adminListContent(), 'unauthorized');
  await admin.adminDeleteContent(item.id);
  assert.equal(await admin.adminGetContent(item.id), null);
});

test('the YouTube connection and transcript drafts', async () => {
  const [admin, reader] = await Promise.all([member('Channel admin', true), member('Reader 2')]);
  assert.deepEqual(await admin.adminGetYouTubeConnection(), { status: 'not_connected', channelTitle: null, connectedAt: null });
  await rejects(admin.adminDraftTranscript('aqz-KE-bpKQ'), 'invalid', /not connected/);
  const invite = await admin.adminCreateYouTubeInvite();
  assert.deepEqual(Object.keys(invite).sort(), ['expiresAt', 'url']);
  const start = await fetch(`${invite.url}/start`, { method: 'POST', redirect: 'manual' });
  const google = await fetch(start.headers.get('location'), { redirect: 'manual' });
  const done = await fetch(google.headers.get('location'), { headers: { Cookie: start.headers.getSetCookie()[0].split(';')[0] } });
  assert.equal(done.status, 200);
  const connection = await admin.adminGetYouTubeConnection();
  assert.deepEqual([connection.status, connection.channelTitle], ['connected', 'CNBC Africa - SPX']);
  assert.deepEqual(await admin.adminDraftTranscript('aqz-KE-bpKQ'), { text: 'Hello & welcome.', language: 'en', automatic: true });
  await rejects(admin.adminDraftTranscript('nope'), 'invalid', /not a valid YouTube video/);
  for (const call of ['adminGetYouTubeConnection', 'adminCreateYouTubeInvite', 'adminDisconnectYouTube', 'adminDraftTranscript']) {
    await rejects(reader[call]('aqz-KE-bpKQ'), 'forbidden');
    await rejects(device()[call]('aqz-KE-bpKQ'), 'unauthorized');
  }
  assert.equal(await admin.adminDisconnectYouTube(), undefined);
  assert.equal((await admin.adminGetYouTubeConnection()).status, 'not_connected');
});

test('every method for topics, articles, Learn, figures, search and the homepage', async () => {
  const [admin, reader] = await Promise.all([member('Editor', true), member('Reader 3')]);
  const visitor = device();
  const writer = await admin.adminSaveWriter(null, { name: 'W', role: '', bio: '', photoUrl: null, isSample: false });
  assert.equal((await admin.adminSaveWriter(writer.id, { name: 'W2', role: '', bio: '', photoUrl: null, isSample: false })).name, 'W2');
  assert.deepEqual((await admin.adminListWriters()).map((w) => w.id), [writer.id]);
  const term = await admin.adminSaveTerm(null, { term: 'Bond', meaning: 'A loan', isSample: true });
  assert.equal((await admin.adminSaveTerm(term.id, { term: 'Bond', meaning: 'Better', isSample: true })).id, term.id);
  const input = { name: 'Coffee', group: 'commodities', unit: 'USD', decimals: 2, source: 'Test', position: 1, onBoard: true, visible: true, isSample: false };
  const figure = await admin.adminSaveFigure(null, input);
  await admin.adminAddFigureValue(figure.id, { asOf: '2026-01-01T00:00:00.000Z', value: 2 });
  assert.equal((await admin.adminAddFigureValue(figure.id, { asOf: '2026-01-02T00:00:00.000Z', value: 3 })).changePercent, 50);
  assert.equal((await admin.adminSaveFigure(figure.id, { ...input, name: 'Beans' })).value, 3);
  assert.deepEqual((await visitor.getFigureHistory(figure.id)).map((v) => v.value), [2, 3]);
  assert.deepEqual((await visitor.listFigures()).map((f) => f.name), ['Beans']);
  // The automatic dollar has no value yet, so only admins see it.
  assert.deepEqual((await admin.adminListFigures()).map((f) => [f.name, f.automatic]), [['US dollar', true], ['Beans', false]]);
  assert.deepEqual((await admin.adminUpdateTopic('markets', { figureIds: [figure.id], intro: 'Hello' })).figureIds, [figure.id]);
  assert.deepEqual([(await admin.adminListTopics()).length, (await visitor.listTopics()).length], [6, 6]);

  const video = await admin.adminCreateContent({ title: 'T', caption: '', synopsis: 's', transcript: 't', source: 'youtube', youtubeId: 'aqz-KE-bpKQ', videoPath: null, visibility: 'public', topic: 'markets' });
  assert.deepEqual((await visitor.listTopicVideos('markets')).items.map((v) => v.id), [video.id]);
  const base = {
    kind: 'explainer', topic: 'markets', title: 'What is a bond?', summary: 'S', keyPoints: [], body: 'B', imageUrl: null, imageAlt: '', imageCredit: '', level: 'basics',
    writerId: writer.id, videoId: video.id, termIds: [term.id], figureIds: [figure.id], isSample: true, visibility: 'private' };
  const article = await admin.adminCreateArticle(base);
  assert.equal(await visitor.getArticle(article.id), null);
  assert.equal((await admin.adminGetArticle(article.id)).writer.name, 'W2');
  await rejects(admin.adminUpdateArticle(article.id, { visibility: 'public', summary: '' }), 'invalid', /a summary/);
  assert.equal((await admin.adminUpdateArticle(article.id, { visibility: 'public' })).visibility, 'public');
  const shown = await visitor.getArticle(article.id);
  assert.deepEqual([shown.video.id, shown.terms[0].id, shown.figures[0].id], [video.id, term.id, figure.id]);
  assert.deepEqual((await visitor.listArticles({ kind: 'explainer', topic: 'markets' })).items.map((a) => a.id), [article.id]);
  assert.deepEqual([(await visitor.listArticles({ kind: 'news' })).items.length, (await admin.adminListArticles({})).items.length], [0, 1]);
  await admin.adminOrderExplainers('basics', [article.id]);
  assert.deepEqual((await visitor.getLearnPath()).map((l) => [l.level, l.articles.length]), [['basics', 1], ['first', 0], ['further', 0]]);
  assert.deepEqual((await visitor.listTerms()).map((t) => t.term), ['Bond']);
  assert.deepEqual([...new Set((await visitor.search('bond & "co"? #')).concat(await visitor.search('what is')).map((r) => r.type))], ['article']);
  assert.deepEqual((await visitor.search('bond')).map((r) => r.type).sort(), ['article', 'term']);
  assert.deepEqual(await visitor.search('\u{1f600}'.repeat(300)), []);
  const page = await visitor.getTopicPage('markets');
  assert.deepEqual([page.topic.intro, page.explainers.length, page.videos.length, page.figures.length], ['Hello', 1, 1, 1]);
  assert.equal(await visitor.getTopicPage('sport'), null);
  // The same calls as for videos.
  assert.equal((await reader.setLiked(article.id, true)).likeCount, 1);
  assert.equal((await visitor.recordShare(article.id)).shareCount, 1);

  const { draft, publishedAt } = await admin.adminGetHomepage();
  assert.ok(publishedAt);
  await admin.adminSaveHomepageDraft({ ...draft, topStoryId: article.id, stage: { ...draft.stage, videoId: video.id, headline: 'Hi' } });
  assert.deepEqual([(await admin.adminPreviewHomepage()).stage.headline, (await visitor.getHomepage()).stage.headline === 'Hi'], ['Hi', false]);
  await admin.adminPublishHomepage();
  assert.deepEqual([(await visitor.getHomepage()).stage.headline, (await visitor.getHomepage()).topStory.id], ['Hi', article.id]);
  await rejects(reader.adminPreviewHomepage(), 'forbidden');
  await rejects(visitor.adminGetHomepage(), 'unauthorized');

  assert.equal(await admin.adminCountSamples(), 2);
  assert.deepEqual(await admin.adminDeleteSamples(), { deleted: 2 });
  assert.equal(await admin.adminGetArticle(article.id), null);
  const [value] = await visitor.getFigureHistory(figure.id);
  await admin.adminDeleteFigureValue(value.id);
  await admin.adminDeleteFigure(figure.id);
  await admin.adminDeleteWriter(writer.id);
  const again = await admin.adminSaveTerm(null, { term: 'Bond', meaning: 'M', isSample: false });
  await admin.adminDeleteTerm(again.id);
  const last = await admin.adminCreateArticle({ ...base, writerId: null, termIds: [], figureIds: [] });
  await admin.adminDeleteArticle(last.id);
  await rejects(admin.adminDeleteArticle(last.id), 'not_found');
});

test('exchange rates', async () => {
  const [admin, reader] = await Promise.all([member('Rates admin', true), member('Reader 4')]);
  const visitor = device();
  assert.equal(await visitor.getBankRates(), null);
  assert.deepEqual(await admin.adminGetRatesFeed(), { lastCheckedAt: null, lastSuccessAt: null, problem: null });
  await rejects(reader.adminRefreshRates(), 'forbidden');
  await rejects(visitor.adminGetRatesFeed(), 'unauthorized');
  const status = await admin.adminRefreshRates();
  assert.deepEqual([status.problem, status.lastSuccessAt], [null, status.lastCheckedAt]);
  const rates = await visitor.getBankRates();
  assert.deepEqual(Object.keys(rates).sort(), ['effectiveAt', 'outdated', 'rates', 'source']);
  assert.deepEqual(rates.rates[0], { bank: 'Bunna Bank', buying: 165.65, selling: 168.96, buyingChange: 0.05, sellingChange: 0.05 });
  const dollar = (await visitor.listFigures()).find((f) => f.automatic);
  assert.deepEqual([dollar.name, dollar.value], ['US dollar', 160.997]);
  await rejects(admin.adminDeleteFigure(dollar.id), 'invalid', /hide it/);
});

test('members are for superadmins', async () => {
  const [admin, reader] = await Promise.all([member('Plain admin', true), member('Reader 6')]);
  await rejects(admin.adminListMembers(), 'forbidden');
  await rejects(device().adminListMembers(), 'unauthorized');
  const boss = await member('Boss', true);
  const { id } = await boss.getCurrentUser();
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import pg from 'pg'; const c = new pg.Client('${DATABASE}'); await c.connect();
    await c.query('update profiles set is_superadmin = true where id = $1', ['${id}']); await c.end();`], { cwd: 'server' });
  assert.equal((await boss.getCurrentUser()).isSuperAdmin, true);
  const readerId = (await reader.getCurrentUser()).id;
  const { items, nextCursor } = await boss.adminListMembers({ search: 'Reader 6', filter: 'all' });
  assert.deepEqual([items.map((m) => [m.id, m.role, m.logins, m.isBanned]), nextCursor], [[[readerId, 'member', ['password'], false]], null]);
  assert.ok((await boss.adminListMembers()).items.length >= 3);
  assert.equal((await boss.adminSetMemberAdmin(readerId, true)).role, 'admin');
  await rejects(boss.adminDeleteMember(readerId), 'invalid', /admin role/);
  await boss.adminSetMemberAdmin(readerId, false);
  assert.equal((await boss.adminSetMemberBanned(readerId, true)).isBanned, true);
  assert.equal(await boss.adminDeleteMember(readerId), undefined);
  assert.equal(await reader.getCurrentUser(), null);
});

test('new videos from YouTube', async () => {
  const [admin, reader] = await Promise.all([member('Feed admin', true), member('Reader 5')]);
  // This test server never calls YouTube, but the switch works.
  const status = await admin.adminGetYouTubeFeed();
  assert.deepEqual(status, { available: false, enabled: true, lastCheckedAt: null, lastSuccessAt: null, problem: null, visibility: 'private', added: [] });
  assert.equal((await admin.adminSetYouTubeFeed(false)).enabled, false);
  assert.equal((await admin.adminSetYouTubeFeed(true)).enabled, true);
  await rejects(admin.adminCheckYouTubeFeed(), 'invalid', /not available/);
  await rejects(reader.adminSetYouTubeFeed(false), 'forbidden');
  await rejects(device().adminGetYouTubeFeed(), 'unauthorized');
});

test('the newsroom and the review', async () => {
  const [admin, reader] = await Promise.all([member('Reviewer', true), member('Reader 7')]);
  const visitor = device();
  // This test server has no AI key, and an outlet that is switched off is not looked at, so nothing goes out.
  assert.deepEqual(await admin.adminGetNewsroom(),
    { available: false, enabled: false, dailyLimit: 5, draftedToday: 0, running: false, lastRunAt: null, lastSuccessAt: null, problem: null, aiReadyAt: null, bestFetchAt: null, extraTopics: [] });
  assert.equal((await admin.adminSetNewsroom({ dailyLimit: 3 })).dailyLimit, 3);
  await rejects(admin.adminRunNewsroom(24), 'invalid', /AI key/);
  assert.deepEqual((await admin.adminListOutlets()).map((o) => o.name), ['Addis Fortune', 'Addis Standard', 'Birr Metrics', 'Capital Ethiopia', 'Ethiopian Business Review', 'Ethiopian News Agency', 'Fana', 'New Business Ethiopia', 'Shega', 'The Reporter']);
  const outlet = await admin.adminSaveOutlet(null, { name: 'New', url: 'https://new.example', enabled: false });
  assert.deepEqual([outlet.url, outlet.readBy, outlet.problem], ['https://new.example/', null, null]);
  assert.equal((await admin.adminSaveOutlet(outlet.id, { name: 'Newer', url: outlet.url, enabled: false })).name, 'Newer');
  await rejects(admin.adminSaveOutlet(null, { name: 'X', url: 'http://x.example', enabled: false }), 'invalid', /https/);
  assert.equal(await admin.adminDeleteOutlet(outlet.id), undefined);

  const sources = [{ name: 'Addis Fortune', url: 'https://addisfortune.news/x' }];
  const input = {
    kind: 'news', topic: 'markets', title: 'Waiting', summary: 'S', keyPoints: [], body: 'B', imageUrl: null, imageAlt: '', imageCredit: '', level: null, writerId: null,
    videoId: null, termIds: [], figureIds: [], sources, seoTitle: 'Search', seoDescription: '', isSample: false, visibility: 'private' };
  const [one, two] = [await admin.adminCreateArticle(input), await admin.adminCreateArticle(input)];
  execFileSync(process.execPath, ['--input-type=module', '-e', `
    import pg from 'pg'; const c = new pg.Client('${DATABASE}'); await c.connect();
    await c.query("update content set awaiting_review = true, awaiting_since = now() where title = 'Waiting'"); await c.end();`], { cwd: 'server' });
  assert.deepEqual([(await admin.adminListReview()).items.length, (await admin.adminListReview('article')).items.length, (await admin.adminListReview('video')).items], [2, 2, []]);
  assert.deepEqual([(await admin.adminCountReview()).articles, (await admin.adminListArticles({ topic: 'markets', kind: 'news' })).items], [2, []]);
  const item = await admin.adminGetReviewItem(one.id);
  assert.deepEqual([item.type, item.article.sources, item.notes.homePlace], ['article', sources, 'none']);
  assert.equal(await admin.adminPublishReviewed(one.id, { homePlace: 'five', fiveLine: 'Line' }), undefined);
  assert.equal(await admin.adminGetReviewItem(one.id), null);
  await rejects(admin.adminPublishReviewed(one.id), 'invalid', /no longer waits/);
  assert.equal(await admin.adminRejectReviewed(two.id), undefined);
  assert.equal((await visitor.getHomepage()).five[0].line, 'Line');
  const shown = await visitor.getArticle(one.id);
  assert.deepEqual([shown.sources, shown.seoTitle, typeof shown.updatedAt], [sources, 'Search', 'string']);
  const page = (await visitor.listSitemap()).find((p) => p.id === one.id);
  assert.deepEqual(page, { type: 'article', id: one.id, title: 'Waiting', kind: 'news', publishedAt: shown.publishedAt, updatedAt: shown.updatedAt });
  await rejects(reader.adminListReview(), 'forbidden');
  await rejects(visitor.adminListOutlets(), 'unauthorized');

  // A server from before the newsroom.
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => Response.json({ id: 'x', title: 'Old', createdAt: 'a', publishedAt: 'b' });
    const old = await visitor.getArticle('x');
    assert.deepEqual([old.sources, old.seoTitle, old.seoDescription, old.updatedAt], [[], '', '', 'b']);
  } finally {
    globalThis.fetch = real;
  }
});

test('failures become safe errors', async () => {
  await rejects(device('http://127.0.0.1:9').listPublicContent(), 'network');
  const real = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response('<h1>Bad gateway: secret detail</h1>', { status: 502 });
    await rejects(device().listPublicContent(), 'unknown', /not available right now/);
    globalThis.fetch = async () => new Response('<html>waking up</html>', { status: 200 });
    await rejects(device().listPublicContent(), 'unknown');
  } finally {
    globalThis.fetch = real;
  }
});
