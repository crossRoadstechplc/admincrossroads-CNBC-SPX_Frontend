import type { Session, SupabaseClient, User } from '@supabase/supabase-js';

import { ApiError, type Api, type Comment, type Content, type ContentInput, type CurrentUser, type Page, type ReportedComment } from '../types';
import { toApiError } from './errors';
import { deleteVideo, getPlayableUrl, uploadVideo } from './video-storage';

const PAGE_SIZE = 20;
const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const CURSOR = /^(\d{4}-\d\d-\d\dT[\d:.]+(?:Z|[+-]\d\d:\d\d))\|([0-9a-f-]{36})$/i;

interface ContentRow {
  id: string;
  title: string;
  caption: string;
  synopsis: string;
  transcript: string;
  source: Content['source'];
  youtube_id: string | null;
  video_path: string | null;
  visibility: Content['visibility'];
  like_count: number;
  share_count: number;
  comment_count: number;
  created_at: string;
  published_at: string | null;
}

async function noYouTube(): Promise<never> {
  throw new ApiError('invalid', 'YouTube captions are not available here.');
}

async function onlyInExpress(): Promise<never> {
  throw new ApiError('invalid', 'This is not available here.');
}

interface CommentRow {
  id: string;
  content_id: string;
  author_name: string;
  is_guest: boolean;
  is_mine: boolean;
  body: string;
  hidden: boolean;
  created_at: string;
}

interface ReportedRow extends CommentRow {
  content_title: string;
  report_count: number;
  reasons: string[];
}

const toContent = (r: ContentRow): Content => ({
  id: r.id,
  topic: null,
  isSample: false,
  title: r.title,
  caption: r.caption,
  synopsis: r.synopsis,
  transcript: r.transcript,
  source: r.source,
  youtubeId: r.youtube_id,
  videoPath: r.video_path,
  visibility: r.visibility,
  likeCount: r.like_count,
  shareCount: r.share_count,
  commentCount: r.comment_count,
  createdAt: r.created_at,
  publishedAt: r.published_at,
});

const toComment = (r: CommentRow): Comment => ({
  id: r.id,
  contentId: r.content_id,
  authorName: r.author_name,
  isGuest: r.is_guest,
  isMine: r.is_mine,
  body: r.body,
  hidden: r.hidden,
  createdAt: r.created_at,
});

/** Accepts only a path inside this app, so a link cannot send people to another site after signing in. */
function requireInAppPath(path: string): string {
  // Browsers treat a backslash as a slash and drop control characters, so "/\\host" would leave the app.
  if (!/^\/(?!\/)[^\\\u0000-\u001f\u007f]*$/.test(path) || path.split(/[?#]/)[0].includes('//')) {
    throw new ApiError('invalid', 'That page cannot be opened after signing in.');
  }
  return path;
}

/** Only the fields that were given, so a partial update leaves the rest alone. */
function toRow(input: Partial<ContentInput>) {
  const row: Partial<ContentRow> = {};
  if (input.title !== undefined) row.title = input.title.trim();
  if (input.caption !== undefined) row.caption = input.caption.trim();
  if (input.synopsis !== undefined) row.synopsis = input.synopsis.trim();
  if (input.transcript !== undefined) row.transcript = input.transcript.trim();
  if (input.source !== undefined) row.source = input.source;
  if (input.youtubeId !== undefined) row.youtube_id = input.youtubeId;
  if (input.videoPath !== undefined) row.video_path = input.videoPath;
  if (input.visibility !== undefined) row.visibility = input.visibility;
  return row;
}

function parseCursor(cursor: string | undefined): { time: string; id: string } | null {
  if (!cursor) return null;
  const match = CURSOR.exec(cursor);
  if (!match) throw new ApiError('invalid', 'This page could not be loaded. Please start again.');
  return { time: match[1], id: match[2] };
}

/** Rows were fetched with one extra, which only tells whether there is a next page. */
function toPage<R extends { id: string }, T>(rows: R[], time: (row: R) => string, map: (row: R) => T): Page<T> {
  const shown = rows.slice(0, PAGE_SIZE);
  const last = shown[shown.length - 1];
  return { items: shown.map(map), nextCursor: rows.length > PAGE_SIZE ? `${time(last)}|${last.id}` : null };
}

interface Result {
  data: unknown;
  error: unknown;
  status?: number;
}

/** Returns the data, or throws an ApiError. The caller names the row type, as there is no generated schema. */
async function unwrap<T>(request: PromiseLike<Result>): Promise<T> {
  let result: Result;
  try {
    result = await request;
  } catch (error) {
    throw toApiError(error);
  }
  if (result.error) {
    throw toApiError(Object.assign({}, result.error, {
      message: (result.error as Error).message,
      status: result.status ?? (result.error as { status?: number }).status,
    }));
  }
  return result.data as T;
}

export interface Connection {
  url: string;
  key: string;
}

/** Takes getters so that nothing is created until the first call. */
export function createApi(getClient: () => SupabaseClient, getConnection: () => Connection): Api {
  let guestSignIn: Promise<void> | null = null;

  async function sessionUser(): Promise<User | null> {
    const { session } = await unwrap<{ session: Session | null }>(getClient().auth.getSession());
    return session?.user ?? null;
  }

  /** Simultaneous first actions share one guest sign-in instead of creating several guests. */
  async function ensureSession(): Promise<void> {
    if (await sessionUser()) return;
    guestSignIn ??= unwrap(getClient().auth.signInAnonymously())
      .then(() => undefined)
      .finally(() => { guestSignIn = null; });
    await guestSignIn;
  }

  async function describe(user: User | null): Promise<CurrentUser | null> {
    if (!user) return null;
    const profile = await unwrap<{ display_name: string | null; is_admin: boolean } | null>(
      getClient().from('profiles').select('display_name, is_admin').eq('id', user.id).maybeSingle());
    if (!profile) {
      // The account was deleted, but this device still holds a session for it.
      await getClient().auth.signOut({ scope: 'local' });
      return null;
    }
    return {
      id: user.id,
      isGuest: user.is_anonymous ?? false,
      isAdmin: profile.is_admin,
      displayName: profile.display_name,
      email: user.email || null,
    };
  }

  async function getSignInOptions(): Promise<{ google: boolean }> {
    const { url, key } = getConnection();
    try {
      const response = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } });
      if (!response.ok) throw { status: response.status };
      const settings = (await response.json()) as { external?: { google?: boolean } };
      return { google: settings.external?.google === true };
    } catch (error) {
      throw toApiError(error);
    }
  }

  /** For clear errors only. The database refuses non-admins whatever happens here. */
  async function requireAdmin(): Promise<void> {
    const me = await describe(await sessionUser());
    if (!me) throw new ApiError('unauthorized', 'Please sign in first.');
    if (!me.isAdmin) throw new ApiError('forbidden', 'Only admins can do this.');
  }

  const rpc = <T>(name: string, args: Record<string, unknown>) =>
    unwrap<T>(getClient().rpc(name, args));

  async function listContent(order: 'published_at' | 'created_at', publicOnly: boolean, cursor?: string) {
    const after = parseCursor(cursor);
    let query = getClient().from('content').select('*');
    if (publicOnly) query = query.eq('visibility', 'public');
    if (after) query = query.or(`${order}.lt."${after.time}",and(${order}.eq."${after.time}",id.lt.${after.id})`);
    const rows = await unwrap<ContentRow[] | null>(
      query.order(order, { ascending: false }).order('id', { ascending: false }).limit(PAGE_SIZE + 1));
    return toPage(rows ?? [], (r) => r[order]!, toContent);
  }

  async function findContent(id: string, publicOnly: boolean): Promise<Content | null> {
    if (!UUID.test(id)) return null;
    let query = getClient().from('content').select('*').eq('id', id);
    if (publicOnly) query = query.eq('visibility', 'public');
    const row = await unwrap<ContentRow | null>(query.maybeSingle());
    return row && toContent(row);
  }

  async function updateContent(id: string, input: Partial<ContentInput>): Promise<Content> {
    await requireAdmin();
    const before = await findContent(id, false);
    if (!before) throw new ApiError('not_found', 'This item no longer exists.');
    const row = await unwrap<ContentRow>(
      getClient().from('content').update(toRow(input)).eq('id', id).select('*').single());
    if (before.videoPath && before.videoPath !== row.video_path) await deleteVideo(getClient(), before.videoPath);
    return toContent(row);
  }

  return {
    async getCurrentUser() {
      return describe(await sessionUser());
    },

    onAuthChange(cb) {
      let latest = 0;
      let active = true;
      const { data } = getClient().auth.onAuthStateChange((event, session) => {
        if (event === 'TOKEN_REFRESHED') return;
        const turn = ++latest;
        // Deferred: calling Supabase from inside this callback can deadlock its session lock.
        setTimeout(async () => {
          const user = await describe(session?.user ?? null).catch(() => null);
          if (active && turn === latest) cb(user);
        }, 0);
      });
      return () => {
        active = false;
        data.subscription.unsubscribe();
      };
    },

    async signUp({ email, password, displayName }) {
      const name = displayName.trim();
      if (name.length < 1 || name.length > 50) {
        throw new ApiError('invalid', 'Your display name must be between 1 and 50 characters.');
      }
      const { session } = await unwrap<{ session: Session | null }>(
        getClient().auth.signUp({ email: email.trim(), password, options: { data: { display_name: name } } }));
      return { needsEmailConfirmation: !session };
    },

    async signIn({ email, password }) {
      await unwrap(getClient().auth.signInWithPassword({ email: email.trim(), password }));
    },

    getSignInOptions,

    async signInWithGoogle(next) {
      const path = requireInAppPath(next);
      // TODO(mobile): open the provider page with expo-web-browser, return through the app's own link scheme
      // (add it to the allowed redirects) and finish with exchangeCodeForSession.
      if (typeof document === 'undefined') {
        throw new ApiError('invalid', 'Google sign-in is not available in the mobile app yet.');
      }
      // Otherwise the browser would leave the app and land on a bare server error.
      if (!(await getSignInOptions()).google) {
        throw new ApiError('invalid', 'Google sign-in is not available right now.');
      }
      await unwrap(getClient().auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: `${window.location.origin}/login?next=${encodeURIComponent(path)}` },
      }));
    },

    async signOut() {
      const { error } = await getClient().auth.signOut({ scope: 'local' });
      if (error) throw toApiError(error);
    },

    listPublicContent: (cursor) => listContent('published_at', true, cursor),
    getPublicContent: (id) => findContent(id, true),

    async getVideoUrl({ id, videoPath }) {
      if (!videoPath) throw new ApiError('invalid', 'This item has no uploaded video.');
      return getPlayableUrl(getClient(), getConnection().url, id);
    },

    async hasLiked(contentId) {
      // No session means no like, so merely opening a page does not create a guest account.
      if (!(await sessionUser())) return false;
      return rpc<boolean>('has_liked', { p_content_id: contentId });
    },

    async setLiked(contentId, liked) {
      await ensureSession();
      const [row] = await rpc<{ liked: boolean; like_count: number }[]>(
        'set_liked', { p_content_id: contentId, p_liked: liked });
      return { liked: row.liked, likeCount: row.like_count };
    },

    async recordShare(contentId) {
      await ensureSession();
      return { shareCount: await rpc<number>('record_share', { p_content_id: contentId }) };
    },

    async listComments(contentId, cursor) {
      const after = parseCursor(cursor);
      const rows = await rpc<CommentRow[]>('list_comments', {
        p_content_id: contentId, p_before: after?.time ?? null, p_before_id: after?.id ?? null, p_limit: PAGE_SIZE + 1,
      });
      return toPage(rows, (r) => r.created_at, toComment);
    },

    async addComment(contentId, body) {
      await ensureSession();
      const [row] = await rpc<CommentRow[]>('add_comment', { p_content_id: contentId, p_body: body });
      return toComment(row);
    },

    async deleteOwnComment(commentId) {
      await ensureSession();
      await rpc('delete_own_comment', { p_comment_id: commentId });
    },

    async reportComment(commentId, reason) {
      await ensureSession();
      await rpc('report_comment', { p_comment_id: commentId, p_reason: reason });
    },

    async blockCommentAuthor(commentId) {
      await ensureSession();
      await rpc('block_comment_author', { p_comment_id: commentId });
    },

    async adminListContent(cursor) {
      await requireAdmin();
      return listContent('created_at', false, cursor);
    },

    async adminGetContent(id) {
      await requireAdmin();
      return findContent(id, false);
    },

    async adminCreateContent(input) {
      await requireAdmin();
      return toContent(await unwrap<ContentRow>(getClient().from('content').insert(toRow(input)).select('*').single()));
    },

    adminUpdateContent: updateContent,
    adminSetVisibility: (id, visibility) => updateContent(id, { visibility }),

    async adminDeleteContent(id) {
      await requireAdmin();
      const row = await unwrap<{ video_path: string | null }>(
        getClient().from('content').delete().eq('id', id).select('video_path').single());
      if (row.video_path) await deleteVideo(getClient(), row.video_path);
    },

    adminUploadVideo(file, fileName, onProgress) {
      const { url, key } = getConnection();
      const headers = async () => {
        await requireAdmin();
        const { session } = await unwrap<{ session: Session | null }>(getClient().auth.getSession());
        return { apikey: key, Authorization: `Bearer ${session?.access_token ?? key}` };
      };
      return uploadVideo(url, headers, file, fileName, onProgress);
    },

    async adminListReported(cursor) {
      const after = parseCursor(cursor);
      const rows = await rpc<ReportedRow[]>('admin_list_reported', {
        p_before: after?.time ?? null, p_before_id: after?.id ?? null, p_limit: PAGE_SIZE + 1,
      });
      return toPage(rows, (r) => r.created_at, (r): ReportedComment => ({
        ...toComment(r), contentTitle: r.content_title, contentType: 'video', reportCount: r.report_count, reasons: r.reasons,
      }));
    },

    adminSetCommentHidden: (commentId, hidden) =>
      rpc('admin_set_comment_hidden', { p_comment_id: commentId, p_hidden: hidden }),
    adminDismissReports: (commentId) => rpc('admin_dismiss_reports', { p_comment_id: commentId }),
    adminBanCommentAuthor: (commentId) => rpc('admin_ban_comment_author', { p_comment_id: commentId }),

    // Only the Express API can do these; the app no longer uses this client.
    adminGetYouTubeConnection: noYouTube,
    adminCreateYouTubeInvite: noYouTube,
    adminDisconnectYouTube: noYouTube,
    adminDraftTranscript: noYouTube,
    listTopicVideos: onlyInExpress,
    getHomepage: onlyInExpress,
    listTopics: onlyInExpress,
    getTopicPage: onlyInExpress,
    listArticles: onlyInExpress,
    getArticle: onlyInExpress,
    getLearnPath: onlyInExpress,
    listTerms: onlyInExpress,
    listFigures: onlyInExpress,
    getFigureHistory: onlyInExpress,
    search: onlyInExpress,
    adminListArticles: onlyInExpress,
    adminGetArticle: onlyInExpress,
    adminCreateArticle: onlyInExpress,
    adminUpdateArticle: onlyInExpress,
    adminDeleteArticle: onlyInExpress,
    adminOrderExplainers: onlyInExpress,
    adminListTopics: onlyInExpress,
    adminUpdateTopic: onlyInExpress,
    adminListWriters: onlyInExpress,
    adminSaveWriter: onlyInExpress,
    adminDeleteWriter: onlyInExpress,
    adminSaveTerm: onlyInExpress,
    adminDeleteTerm: onlyInExpress,
    adminListFigures: onlyInExpress,
    adminSaveFigure: onlyInExpress,
    adminDeleteFigure: onlyInExpress,
    adminAddFigureValue: onlyInExpress,
    adminDeleteFigureValue: onlyInExpress,
    adminGetHomepage: onlyInExpress,
    adminSaveHomepageDraft: onlyInExpress,
    adminPreviewHomepage: onlyInExpress,
    adminPublishHomepage: onlyInExpress,
    adminCountSamples: onlyInExpress,
    adminDeleteSamples: onlyInExpress,
    getBankRates: onlyInExpress,
    recordView: onlyInExpress,
    adminGetRatesFeed: onlyInExpress,
    adminRefreshRates: onlyInExpress,
    adminListMembers: onlyInExpress,
    adminSetMemberAdmin: onlyInExpress,
    adminSetMemberBanned: onlyInExpress,
    adminDeleteMember: onlyInExpress,
    adminGetYouTubeFeed: onlyInExpress,
    adminCheckYouTubeFeed: onlyInExpress,
    adminSetYouTubeFeed: onlyInExpress,
    listSitemap: onlyInExpress,
    adminListOutlets: onlyInExpress,
    adminSaveOutlet: onlyInExpress,
    adminDeleteOutlet: onlyInExpress,
    adminGetNewsroom: onlyInExpress,
    adminSetNewsroom: onlyInExpress,
    adminRunNewsroom: onlyInExpress,
    adminListReview: onlyInExpress,
    adminCountReview: onlyInExpress,
    adminGetReviewItem: onlyInExpress,
    adminPublishReviewed: onlyInExpress,
    adminRejectReviewed: onlyInExpress,
    listPrices: onlyInExpress,
    getPriceHistory: onlyInExpress,
    adminGetPrices: onlyInExpress,
    adminSetPrices: onlyInExpress,
    adminRunPrices: onlyInExpress,
    adminSavePriceSource: onlyInExpress,
    adminDeletePriceSource: onlyInExpress,
    adminOrderPriceSources: onlyInExpress,
    adminSavePriceItem: onlyInExpress,
    adminDeletePriceItem: onlyInExpress,
    adminOrderPriceItems: onlyInExpress,
    adminTypePrice: onlyInExpress,
    adminApprovePrices: onlyInExpress,
    adminRejectPrices: onlyInExpress,
  };
}
