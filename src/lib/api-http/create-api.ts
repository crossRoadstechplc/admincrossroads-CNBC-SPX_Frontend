import {
  ApiError, type Api, type Article, type ArticleSummary, type BankRates, type Comment, type Content, type CurrentUser, type Figure,
  type FigureValue, type Homepage, type HomepageSettings, type LearnLevel, type MarketGroup, type Member, type NewsOutlet, type NewsroomStatus, type Page, type PricesAdmin, type RatesFeedStatus, type ReportedComment,
  type ReviewCounts, type ReviewItem, type SearchGroup, type SearchHit, type SearchKind, type SitemapItem, type Term, type Topic, type TopicPage, type TranscriptDraft, type Writer, type YouTubeConnection,
  type YouTubeFeedStatus,
} from '../types';
import { goToGoogle, requireInAppPath, takeReturn } from './google';
import { networkError, toApiError } from './request';
import { checkSiteLock, sitePass } from './site-pass';
import type { TokenStore } from './token-store';
import { uploadVideo } from './upload';

/** Adds the values that are set to the address. */
function withQuery(path: string, values: Record<string, string | undefined>) {
  const parts = Object.entries(values).flatMap(([name, value]) => (value ? [`${name}=${encodeURIComponent(value)}`] : []));
  return parts.length ? `${path}?${parts.join('&')}` : path;
}
const withCursor = (path: string, cursor?: string) => withQuery(path, { cursor });
const id = encodeURIComponent;
/** The server still asks for this. The website has no samples. */
const NOT_A_SAMPLE = { isSample: false };

/** The website and the server are updated separately. A server from before the newsroom leaves these out. */
const withNewFields = (article: Article): Article => ({
  ...article, sources: article.sources ?? [], seoTitle: article.seoTitle ?? '', seoDescription: article.seoDescription ?? '',
  updatedAt: article.updatedAt ?? article.publishedAt ?? article.createdAt,
});

/** A server from before the search over everything answers with one list, whatever is asked. */
type OldHit = { type: 'article'; article: ArticleSummary } | { type: 'video'; video: Content } | { type: 'term'; term: Term };

function searchGroups(answer: { groups: SearchGroup[] } | OldHit[]): SearchGroup[] {
  if (!Array.isArray(answer)) return answer.groups;
  const groups = new Map<SearchKind, SearchHit[]>([['stories', []], ['videos', []], ['lessons', []], ['words', []]]);
  for (const hit of answer) {
    if (hit.type === 'term') groups.get('words')!.push(hit);
    else if (hit.type === 'video') groups.get('videos')!.push({ ...hit, excerpt: '' });
    else groups.get(hit.article.kind === 'explainer' ? 'lessons' : 'stories')!.push({ ...hit, excerpt: '' });
  }
  return [...groups].flatMap(([kind, results]) => (results.length ? [{ kind, total: results.length, results: results.slice(0, 20) }] : []));
}

/** Talks to server/. Takes a getter so that nothing is needed until the first call. */
export function createApi(getBaseUrl: () => string, tokens: TokenStore): Api {
  const listeners = new Set<(user: CurrentUser | null) => void>();
  let latest = 0;
  let returned: Promise<void> | null = null;

  async function send<T>(method: string, path: string, body?: unknown): Promise<T> {
    const token = await tokens.get();
    const pass = sitePass();
    let status: number;
    let text: string;
    try {
      const response = await fetch(`${getBaseUrl()}${path}`, {
        method,
        // The session cookie, when the web app and the API share a site. Apps only use the token.
        credentials: typeof document === 'undefined' ? 'omit' : 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          ...(pass ? { 'X-Site-Pass': pass } : {}),
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      status = response.status;
      text = await response.text();
    } catch (error) {
      throw error instanceof ApiError ? error : networkError();
    }
    checkSiteLock(status, text, pass);
    if (status < 200 || status >= 300) throw toApiError(status, text);
    if (!text) return undefined as T;
    try {
      return JSON.parse(text) as T;
    } catch {
      throw toApiError(status, text);
    }
  }

  /** On the way back from Google, first turns the code in the address into a session. */
  async function finishGoogle() {
    const back = await takeReturn();
    if (!back) return;
    try {
      await tokens.set((await send<{ token: string }>('POST', '/api/session/exchange', back)).token);
      tokens.announce();
    } catch {
      // The log in page sees that nobody is signed in and says so.
    }
  }

  async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
    await (returned ??= finishGoogle());
    return send<T>(method, path, body);
  }

  async function orNull<T>(result: Promise<T>): Promise<T | null> {
    try {
      return await result;
    } catch (error) {
      if (error instanceof ApiError && error.code === 'not_found') return null;
      throw error;
    }
  }

  async function getCurrentUser(): Promise<CurrentUser | null> {
    const before = await tokens.get();
    const { user } = await request<{ user: CurrentUser | null }>('GET', '/api/session');
    // Forgets a token that has expired, unless someone signed in meanwhile.
    if (!user && before && before === (await tokens.get())) await tokens.set(null);
    return user;
  }

  async function notify() {
    const turn = ++latest;
    const user = await getCurrentUser().catch(() => null);
    if (turn === latest) for (const cb of [...listeners]) cb(user);
  }

  async function startSession(path: string, body: unknown) {
    const { token } = await request<{ token?: string }>('POST', path, body);
    await tokens.set(token ?? null);
    tokens.announce();
    void notify();
  }

  /** Adds a new one without an id, or replaces the one with that id. */
  const save = <T>(path: string, itemId: string | null, input: unknown) =>
    itemId === null ? request<T>('POST', path, input) : request<T>('PUT', `${path}/${id(itemId)}`, input);

  const readArticle = async (method: string, path: string, input?: unknown) => withNewFields(await request<Article>(method, path, input));

  const getSignInOptions = () => request<{ google: boolean }>('GET', '/api/config');

  return {
    getCurrentUser,

    onAuthChange(cb) {
      const listener = (user: CurrentUser | null) => cb(user);
      listeners.add(listener);
      const stop = tokens.subscribe(() => void getCurrentUser().catch(() => null).then((user) => {
        if (listeners.has(listener)) cb(user);
      }));
      return () => {
        listeners.delete(listener);
        stop();
      };
    },

    async signUp({ email, password, displayName }) {
      await startSession('/api/session/sign-up', { email, password, displayName });
      return { needsEmailConfirmation: false };
    },
    signIn: ({ email, password }) => startSession('/api/session/sign-in', { email, password }),
    getSignInOptions,

    async signInWithGoogle(next) {
      const path = requireInAppPath(next);
      if (!(await getSignInOptions()).google) {
        throw new ApiError('invalid', 'Google sign-in is not available right now.');
      }
      // On the web the page is gone by now. The apps get the answer here.
      const back = await goToGoogle(getBaseUrl(), path);
      if (back) await startSession('/api/session/exchange', back);
    },

    async signOut() {
      await request('POST', '/api/session/sign-out');
      await tokens.set(null);
      tokens.announce();
      void notify();
    },

    listPublicContent: (cursor) => request<Page<Content>>('GET', withCursor('/api/content', cursor)),
    getPublicContent: (contentId) => orNull(request<Content>('GET', `/api/content/${id(contentId)}`)),
    async getVideoUrl(content) {
      if (!content.videoPath) throw new ApiError('invalid', 'This item has no uploaded video.');
      return (await request<{ url: string }>('GET', `/api/content/${id(content.id)}/video-url`)).url;
    },

    listTopicVideos: (topic, cursor) => request<Page<Content>>('GET', withCursor(`/api/topics/${id(topic)}/videos`, cursor)),
    getHomepage: () => request<Homepage>('GET', '/api/homepage'),
    listTopics: () => request<Topic[]>('GET', '/api/topics'),
    getTopicPage: (slug) => orNull(request<TopicPage>('GET', `/api/topics/${id(slug)}`)),
    listArticles: ({ kind, topic }, cursor) =>
      request<Page<ArticleSummary>>('GET', withQuery('/api/articles', { kind, topic, cursor })),
    getArticle: (articleId) => orNull(readArticle('GET', `/api/articles/${id(articleId)}`)),
    listSitemap: () => request<SitemapItem[]>('GET', '/api/sitemap'),
    getLearnPath: () => request<{ level: LearnLevel; articles: ArticleSummary[] }[]>('GET', '/api/learn'),
    listTerms: () => request<Term[]>('GET', '/api/terms'),
    listFigures: () => request<Figure[]>('GET', '/api/figures'),
    getFigureHistory: (figureId) => request<FigureValue[]>('GET', `/api/figures/${id(figureId)}/history`),
    getBankRates: () => request<BankRates | null>('GET', '/api/bank-rates'),
    search: async (query) =>
      searchGroups(await request('GET', withQuery('/api/search', { q: [...query].slice(0, 200).join(''), scope: 'all' }))),

    hasLiked: async (contentId) => (await request<{ liked: boolean }>('GET', `/api/content/${id(contentId)}/like`)).liked,
    setLiked: (contentId, liked) => request('PUT', `/api/content/${id(contentId)}/like`, { liked }),
    recordShare: (contentId) => request('POST', `/api/content/${id(contentId)}/shares`),
    recordView: (contentId) => request('POST', `/api/content/${id(contentId)}/views`),
    listComments: (contentId, cursor) =>
      request<Page<Comment>>('GET', withCursor(`/api/content/${id(contentId)}/comments`, cursor)),
    addComment: (contentId, body) => request<Comment>('POST', `/api/content/${id(contentId)}/comments`, { body }),
    deleteOwnComment: (commentId) => request('DELETE', `/api/comments/${id(commentId)}`),
    reportComment: (commentId, reason) => request('POST', `/api/comments/${id(commentId)}/reports`, { reason }),
    blockCommentAuthor: (commentId) => request('POST', `/api/comments/${id(commentId)}/block-author`),

    adminListContent: (cursor) => request<Page<Content>>('GET', withCursor('/api/admin/content', cursor)),
    adminGetContent: (contentId) => orNull(request<Content>('GET', `/api/admin/content/${id(contentId)}`)),
    adminCreateContent: (input) => request<Content>('POST', '/api/admin/content', input),
    adminUpdateContent: (contentId, input) => request<Content>('PATCH', `/api/admin/content/${id(contentId)}`, input),
    adminSetVisibility: (contentId, visibility) =>
      request<Content>('PATCH', `/api/admin/content/${id(contentId)}`, { visibility }),
    adminDeleteContent: (contentId) => request('DELETE', `/api/admin/content/${id(contentId)}`),
    adminUploadVideo: (file, fileName, onProgress) => uploadVideo(getBaseUrl, tokens.get, file, fileName, onProgress),
    adminListReported: (cursor) => request<Page<ReportedComment>>('GET', withCursor('/api/admin/reports', cursor)),
    adminSetCommentHidden: (commentId, hidden) =>
      request('PUT', `/api/admin/comments/${id(commentId)}/hidden`, { hidden }),
    adminDismissReports: (commentId) => request('DELETE', `/api/admin/comments/${id(commentId)}/reports`),
    adminBanCommentAuthor: (commentId) => request('POST', `/api/admin/comments/${id(commentId)}/ban-author`),
    adminGetYouTubeConnection: () => request<YouTubeConnection>('GET', '/api/admin/youtube/connection'),
    adminCreateYouTubeInvite: () => request<{ url: string; expiresAt: string }>('POST', '/api/admin/youtube/invites'),
    adminDisconnectYouTube: () => request('DELETE', '/api/admin/youtube/connection'),
    adminDraftTranscript: (youtubeId) => request<TranscriptDraft>('POST', '/api/admin/youtube/transcript', { youtubeId }),

    adminListArticles: ({ kind, topic }, cursor) =>
      request<Page<ArticleSummary>>('GET', withQuery('/api/admin/articles', { kind, topic, cursor })),
    adminGetArticle: (articleId) => orNull(readArticle('GET', `/api/admin/articles/${id(articleId)}`)),
    adminCreateArticle: (input) => readArticle('POST', '/api/admin/articles', { ...input, ...NOT_A_SAMPLE }),
    adminUpdateArticle: (articleId, input) => readArticle('PATCH', `/api/admin/articles/${id(articleId)}`, input),
    adminDeleteArticle: (articleId) => request('DELETE', `/api/admin/articles/${id(articleId)}`),
    adminOrderExplainers: (level, articleIds) => request('PUT', '/api/admin/explainers/order', { level, articleIds }),
    adminListTopics: () => request<Topic[]>('GET', '/api/admin/topics'),
    adminUpdateTopic: (slug, input) => request<Topic>('PATCH', `/api/admin/topics/${id(slug)}`, input),
    adminListWriters: () => request<Writer[]>('GET', '/api/admin/writers'),
    adminSaveWriter: (writerId, input) => save<Writer>('/api/admin/writers', writerId, { ...input, ...NOT_A_SAMPLE }),
    adminDeleteWriter: (writerId) => request('DELETE', `/api/admin/writers/${id(writerId)}`),
    adminSaveTerm: (termId, input) => save<Term>('/api/admin/terms', termId, { ...input, ...NOT_A_SAMPLE }),
    adminDeleteTerm: (termId) => request('DELETE', `/api/admin/terms/${id(termId)}`),
    adminListFigures: () => request<Figure[]>('GET', '/api/admin/figures'),
    adminSaveFigure: (figureId, input) => save<Figure>('/api/admin/figures', figureId, { ...input, ...NOT_A_SAMPLE }),
    adminGetRatesFeed: () => request<RatesFeedStatus>('GET', '/api/admin/rates-feed'),
    adminRefreshRates: () => request<RatesFeedStatus>('POST', '/api/admin/rates-feed/refresh'),
    adminListMembers: ({ search, filter, cursor } = {}) =>
      request<Page<Member>>('GET', withQuery('/api/admin/members', { search: search && [...search].slice(0, 100).join(''), filter, cursor })),
    adminSetMemberAdmin: (memberId, isAdmin) => request<Member>('PUT', `/api/admin/members/${id(memberId)}/admin`, { isAdmin }),
    adminSetMemberBanned: (memberId, isBanned) => request<Member>('PUT', `/api/admin/members/${id(memberId)}/banned`, { isBanned }),
    adminDeleteMember: (memberId) => request('DELETE', `/api/admin/members/${id(memberId)}`),
    adminGetYouTubeFeed: () => request<YouTubeFeedStatus>('GET', '/api/admin/youtube/feed'),
    adminCheckYouTubeFeed: () => request<YouTubeFeedStatus>('POST', '/api/admin/youtube/feed/check'),
    adminSetYouTubeFeed: (enabled) => request<YouTubeFeedStatus>('PUT', '/api/admin/youtube/feed', { enabled }),
    adminDeleteFigure: (figureId) => request('DELETE', `/api/admin/figures/${id(figureId)}`),
    adminAddFigureValue: (figureId, value) => request<Figure>('POST', `/api/admin/figures/${id(figureId)}/values`, value),
    adminDeleteFigureValue: (valueId) => request('DELETE', `/api/admin/figure-values/${id(valueId)}`),
    adminGetHomepage: () => request<{ draft: HomepageSettings; published: HomepageSettings; publishedAt: string | null }>(
      'GET', '/api/admin/homepage'),
    adminSaveHomepageDraft: (settings) => request('PUT', '/api/admin/homepage/draft', settings),
    adminPreviewHomepage: () => request<Homepage>('GET', '/api/admin/homepage/preview'),
    adminPublishHomepage: () => request('POST', '/api/admin/homepage/publish'),
    adminListOutlets: () => request<NewsOutlet[]>('GET', '/api/admin/outlets'),
    adminSaveOutlet: (outletId, input) => save<NewsOutlet>('/api/admin/outlets', outletId, input),
    adminDeleteOutlet: (outletId) => request('DELETE', `/api/admin/outlets/${id(outletId)}`),
    adminGetNewsroom: () => request<NewsroomStatus>('GET', '/api/admin/newsroom'),
    adminSetNewsroom: (input) => request<NewsroomStatus>('PUT', '/api/admin/newsroom', input),
    adminRunNewsroom: (hours) => request<NewsroomStatus>('POST', '/api/admin/newsroom/run', { hours }),
    adminListReview: (type, cursor) => request<Page<ReviewItem>>('GET', withQuery('/api/admin/review', { type, cursor })),
    adminCountReview: () => request<ReviewCounts>('GET', '/api/admin/review/count'),
    adminGetReviewItem: (itemId) => orNull(request<ReviewItem>('GET', `/api/admin/review/${id(itemId)}`)),
    adminPublishReviewed: (itemId, place) => request('POST', `/api/admin/review/${id(itemId)}/publish`, place),
    adminRejectReviewed: (itemId) => request('POST', `/api/admin/review/${id(itemId)}/reject`),

    listPrices: async () => (await orNull(request<MarketGroup[]>('GET', '/api/prices'))) ?? [],
    getPriceHistory: (itemId) => request<{ asOf: string; value: number }[]>('GET', `/api/prices/${id(itemId)}/history`),
    adminGetPrices: () => request<PricesAdmin>('GET', '/api/admin/prices'),
    adminSetPrices: (input) => request('PUT', '/api/admin/prices', input),
    adminRunPrices: (kind) => request('POST', '/api/admin/prices/run', kind ? { kind } : {}),
    adminSavePriceSource: (sourceId, input) => save('/api/admin/prices/sources', sourceId, input),
    adminDeletePriceSource: (sourceId) => request('DELETE', `/api/admin/prices/sources/${id(sourceId)}`),
    adminOrderPriceSources: (kind, ids) => request('PUT', '/api/admin/prices/sources/order', { kind, ids }),
    adminSetBankItems: (sourceId, itemIds) => request('PUT', `/api/admin/prices/sources/${id(sourceId)}/home`, { itemIds }),
    adminSavePriceItem: (itemId, input) => save('/api/admin/prices/items', itemId, input),
    adminDeletePriceItem: (itemId) => request('DELETE', `/api/admin/prices/items/${id(itemId)}`),
    adminOrderPriceItems: (kind, ids) => request('PUT', '/api/admin/prices/items/order', { kind, ids }),
    adminTypePrice: (itemId, price) => request('POST', `/api/admin/prices/items/${id(itemId)}/value`, price),
    adminApprovePrices: (ids) => request('POST', '/api/admin/prices/approve', { ids }),
    adminRejectPrices: (ids) => request('POST', '/api/admin/prices/reject', { ids }),
  };
}
