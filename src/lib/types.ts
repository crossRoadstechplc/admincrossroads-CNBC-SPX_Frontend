// Shared contract between the backend (src/lib/api, supabase/) and the UI. Change it only by agreement.
export type VideoSource = 'youtube' | 'upload';
export type Visibility = 'public' | 'private';

export type TopicSlug = 'economics' | 'policy' | 'finance' | 'markets' | 'industries' | 'technology';

/** A video. Articles are the Article type; both ids work with likes, shares and comments. */
export interface Content {
  id: string;
  topic: TopicSlug | null;
  title: string;
  caption: string;
  synopsis: string;
  transcript: string;
  source: VideoSource;
  youtubeId: string | null;
  /** Storage path of an uploaded video; get a playable URL from getVideoUrl. */
  videoPath: string | null;
  visibility: Visibility;
  likeCount: number;
  shareCount: number;
  /** Times it was played on our own site and apps, not on YouTube. Missing on an older server. */
  viewCount?: number;
  commentCount: number;
  createdAt: string;
  publishedAt: string | null;
}

export interface ContentInput {
  topic?: TopicSlug | null;
  title: string;
  caption: string;
  synopsis: string;
  transcript: string;
  source: VideoSource;
  youtubeId: string | null;
  videoPath: string | null;
  visibility: Visibility;
}

export interface Comment {
  id: string;
  contentId: string;
  /** The author's display name. */
  authorName: string;
  isGuest: boolean;
  /** True when the current session wrote it. */
  isMine: boolean;
  body: string;
  hidden: boolean;
  createdAt: string;
}

export interface ReportedComment extends Comment {
  contentTitle: string;
  contentType: 'video' | 'article';
  reportCount: number;
  reasons: string[];
}

export interface CurrentUser {
  id: string;
  isGuest: boolean;
  isAdmin: boolean;
  /** May also manage people. Missing on an older server. Always an admin too. */
  isSuperAdmin?: boolean;
  displayName: string | null;
  email: string | null;
}

/** An account as superadmins see it. */
export interface Member {
  id: string;
  displayName: string;
  email: string;
  role: 'member' | 'admin' | 'superadmin';
  /** Stopped from commenting. */
  isBanned: boolean;
  /** How this person can log in. */
  logins: ('google' | 'password')[];
  commentCount: number;
  createdAt: string;
}
export type MemberFilter = 'all' | 'admins' | 'banned';

export interface Page<T> {
  items: T[];
  /** Pass back as `cursor` for the next page; null at the end. */
  nextCursor: string | null;
}

/** Every rejected call throws ApiError with a message that is safe to show. */
export type ApiErrorCode =
  | 'unauthorized' | 'forbidden' | 'not_found' | 'invalid' | 'rate_limited' | 'blocked' | 'network' | 'unknown';

export class ApiError extends Error {
  constructor(public code: ApiErrorCode, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface UploadHandle {
  /** Resolves with the storage path for ContentInput.videoPath. */
  promise: Promise<string>;
  cancel(): void;
}

export interface Topic {
  slug: TopicSlug;
  name: string;
  intro: string;
  /** Hidden topics are left out of menus and the homepage, and their page is not found. */
  visible: boolean;
  /** Up to 3 figures for the top of the topic's page. */
  figureIds: string[];
}

export interface Writer {
  id: string;
  name: string;
  role: string;
  bio: string;
  /** https address, or null for initials. */
  photoUrl: string | null;
}

/** opinion pieces are the "Voices"; explainers make up Learn. */
export type ArticleKind = 'news' | 'opinion' | 'explainer';
/** The three steps of the learning path. */
export type LearnLevel = 'basics' | 'first' | 'further';

export interface ArticleSummary {
  id: string;
  kind: ArticleKind;
  topic: TopicSlug | null;
  title: string;
  summary: string;
  /** https address, or null: the app then draws its own topic picture, or uses the video's picture. */
  imageUrl: string | null;
  imageAlt: string;
  /** Only for explainers. */
  level: LearnLevel | null;
  writer: Writer | null;
  /** YouTube ID of the linked video when that video is public, for its picture. */
  youtubeId: string | null;
  readingMinutes: number;
  visibility: Visibility;
  likeCount: number;
  shareCount: number;
  commentCount: number;
  createdAt: string;
  publishedAt: string | null;
}

export interface Article extends ArticleSummary {
  /** "The short version": up to 3 points. */
  keyPoints: string[];
  /**
   * Text with a little formatting: blank line = new paragraph, "## " heading, "- " list, "> " quote, **bold**,
   * [text](https://...). Nothing else, and never HTML.
   */
  body: string;
  imageCredit: string;
  /** Where the story comes from, shown under the text. News needs at least one before it can be public. */
  sources: ArticleSource[];
  /** For search engines. Empty: the title and the summary are used. */
  seoTitle: string;
  seoDescription: string;
  /** When its text was last changed. Likes, shares and comments do not count. */
  updatedAt: string;
  /** Null for visitors when the video is private. */
  video: Content | null;
  terms: Term[];
  figures: Figure[];
}

export interface ArticleSource {
  /** Such as "Addis Fortune". */
  name: string;
  /** https address of the original story, or null for a source without a page, such as an interview. */
  url: string | null;
}

export interface ArticleInput {
  kind: ArticleKind;
  topic: TopicSlug | null;
  title: string;
  summary: string;
  keyPoints: string[];
  body: string;
  imageUrl: string | null;
  imageAlt: string;
  imageCredit: string;
  /** At most 10. */
  sources: ArticleSource[];
  /** At most 70 characters. */
  seoTitle: string;
  /** At most 170 characters. */
  seoDescription: string;
  level: LearnLevel | null;
  writerId: string | null;
  videoId: string | null;
  termIds: string[];
  figureIds: string[];
  visibility: Visibility;
}

export interface Term {
  id: string;
  term: string;
  meaning: string;
}

export type FigureGroup = 'currency' | 'shares' | 'commodities' | 'bonds';

export interface FigureInput {
  name: string;
  group: FigureGroup;
  /** Such as "ETB", "USD per pound" or "%". */
  unit: string;
  decimals: number;
  source: string;
  position: number;
  /** Shown on the homepage's board. */
  onBoard: boolean;
  visible: boolean;
}

/** One market figure with its newest value. */
export interface Figure extends FigureInput {
  id: string;
  /** Its values come from an outside service, so nobody types them. Name, order and visibility can still be changed. */
  automatic: boolean;
  value: number | null;
  /** Percent against the value before it; null when there is none. */
  changePercent: number | null;
  asOf: string | null;
}

export interface BankRate {
  bank: string;
  /** Birr for one US dollar, as the source gives it. */
  buying: number;
  selling: number;
  /** Difference in birr from the set before it; null when the bank was not in it. */
  buyingChange: number | null;
  sellingChange: number | null;
}

/** What banks pay and ask for US dollars. The official rate is a normal market figure. */
export interface BankRates {
  source: string;
  /** When these rates applied. May be old: always show it. */
  effectiveAt: string;
  /** More than 3 days old: say so clearly beside the rates. */
  outdated: boolean;
  /** Highest buying rate first. */
  rates: BankRate[];
}

/** Automatic adding of new videos from the CNBC Africa - SPX channel on YouTube. */
export interface YouTubeFeedStatus {
  /** False when this server's own settings rule it out, whatever the switch says. */
  available: boolean;
  /** The switch that admins turn on and off. Kept in the database. */
  enabled: boolean;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  problem: string | null;
  /** How new videos arrive: private waits for an editor. */
  visibility: Visibility;
  /** Videos added automatically since the server started, newest first, at most 10. */
  added: { id: string; title: string }[];
}

/** A news outlet whose stories the drafts are based on. */
export interface NewsOutlet {
  id: string;
  name: string;
  /** The address an admin entered: the outlet's site, one of its sections, or a feed. */
  url: string;
  enabled: boolean;
  /** How it is read: its feed, or the links on the page when it has none. Null until it was read once. */
  readBy: 'feed' | 'page' | null;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  /** Plain words, or null when the last check worked. */
  problem: string | null;
}
export type NewsOutletInput = Pick<NewsOutlet, 'name' | 'url' | 'enabled'>;

/** Automatic drafting of articles from the outlets. Drafts are never published by themselves. */
export interface NewsroomStatus {
  /** False when the server has no AI key. Outlets can be managed all the same. */
  available: boolean;
  /** The switch that admins turn on and off. */
  enabled: boolean;
  /** Most drafts in one day (Addis Ababa time), 1 to 20. */
  dailyLimit: number;
  draftedToday: number;
  /** A round is going on now: ask again in a few seconds. */
  running: boolean;
  lastRunAt: string | null;
  lastSuccessAt: string | null;
  problem: string | null;
  /** From when the AI accepts requests again after its limit was reached. Null when there is no such limit now. */
  aiReadyAt: string | null;
  /** When the AI's daily requests start again next. Null without an AI key. */
  bestFetchAt: string | null;
  /** Used beside business and Ethiopia, and only when an admin fetches by hand. At most 10, each 2 to 60 characters. */
  extraTopics: string[];
}

/** How far back a round started by hand looks. Automatic rounds always take the past 24. */
export type FetchHours = 24 | 36 | 72;

/** Where on the homepage: the top story, a line in "Today in five", or neither. */
export type HomePlace = 'top' | 'five' | 'none';

/** A statement in a draft beside the words in the outlet's story that it rests on. */
export interface DraftFact {
  statement: string;
  quote: string;
  sourceName: string;
  sourceUrl: string;
  /** The server found the quote word for word in the story. False: check it with extra care. */
  confirmed: boolean;
}

/** What helps a person to judge a draft. Only for admins. */
export interface DraftNotes {
  /** Suggested place on the homepage, and why these pages (topic, Learn, homepage) were suggested. */
  homePlace: HomePlace;
  /** Suggested line for "Today in five". May be empty. */
  fiveLine: string;
  placeReason: string;
  facts: DraftFact[];
  /** Plain words, such as numbers that are in no source, or sentences too close to a source. */
  warnings: string[];
}

/** Something that waits for a person. */
export type ReviewItem =
  | { type: 'article'; id: string; waitingSince: string; article: Article; notes: DraftNotes }
  | { type: 'video'; id: string; waitingSince: string; video: Content };

export interface ReviewCounts {
  articles: number;
  videos: number;
  /** Comments that people reported. They are handled on the comments page. */
  reports: number;
}

/** One public page for the sitemap. */
export interface SitemapItem {
  type: 'article' | 'video';
  id: string;
  title: string;
  /** Null for videos. */
  kind: ArticleKind | null;
  publishedAt: string;
  updatedAt: string;
}

/** For admins: whether exchange rates still arrive. */
export interface RatesFeedStatus {
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  /** Plain words, or null when the last check worked. */
  problem: string | null;
}

export interface FigureValue {
  id: string;
  asOf: string;
  value: number;
}

export type HomeBlock = 'stage' | 'board' | 'top' | 'topics' | 'start' | 'voices' | 'videos';

/** What an admin chooses. Anything left empty is filled with the newest public item. */
export interface HomepageSettings {
  stage: {
    videoId: string | null;
    /** Empty: the video's own title and caption. */
    headline: string;
    summary: string;
    /** Seconds. The stage repeats this part; endSeconds null means to the end. */
    startSeconds: number;
    endSeconds: number | null;
  };
  /** Up to 3. */
  nextVideoIds: string[];
  /** "Today in five": up to 5, hidden when empty. An empty line shows the article's title. */
  five: { articleId: string; line: string }[];
  topStoryId: string | null;
  /** Every block once, in order. The stage always comes first. */
  blocks: { block: HomeBlock; visible: boolean }[];
}

export type PriceKind = 'currency' | 'commodity' | 'share';

/** What one outlet, or an admin, says something costs. */
export interface Price {
  /** Null when an admin typed it, but a currency's always has its bank. */
  sourceId: string | null;
  sourceName: string;
  sourceUrl: string | null;
  /** For a currency: buying, in birr for one unit. */
  value: number;
  /** Only for currencies. */
  selling: number | null;
  /** Against the day before it from the same source. */
  changePercent: number | null;
  asOf: string;
}

export interface PricedItem {
  id: string;
  kind: PriceKind;
  name: string;
  /** Such as "USD" or "TELE". May be empty. */
  code: string;
  unit: string;
  decimals: number;
  price: Price;
  /** The other outlets, to compare. Always empty on the homepage. */
  others: Price[];
}

/** What one bank says. On the homepage only for the items there, in GET /api/prices for all of them. */
export interface HomeOutlet {
  sourceId: string;
  /** The short name for visitors, or the outlet's name. */
  name: string;
  sourceName: string;
  sourceUrl: string | null;
  /** In the order of the group's items. An item without a price here is left out. */
  prices: {
    itemId: string;
    value: number;
    selling: number | null;
    asOf: string;
    /** Only when an admin typed a link for this price that is not the bank's page. */
    sourceUrl?: string;
  }[];
}

export interface MarketGroup {
  kind: PriceKind;
  items: PricedItem[];
  /** All visible items with a price, also those that are not in `items`. */
  total: number;
  /** How many of all of them rose, fell or stayed the same. Without those that have no day before. */
  moves: { up: number; down: number; same: number };
  /** Only for currencies: on the homepage the banks chosen for it, elsewhere all. Missing on a server from before the banks. */
  outlets?: HomeOutlet[];
}

export interface PriceSourceInput {
  /** Cannot be changed later. */
  kind: PriceKind;
  name: string;
  /** https address. Only a currency's may be empty: a bank whose prices are typed by hand. */
  url: string;
  enabled: boolean;
  /** Only for currencies, no limit. Left out: unchanged, or false for a new one. */
  onHome?: boolean;
  /** For visitors, at most 40 characters. Left out: unchanged, or empty for a new one. */
  shortName?: string;
}

export interface PriceSource extends PriceSourceInput {
  id: string;
  onHome: boolean;
  shortName: string;
  /** Only for currencies: the items this bank shows on the homepage, at most 5, in their order. Missing on an older server. */
  homeItems?: string[];
  position: number;
  lastCheckedAt: string | null;
  lastSuccessAt: string | null;
  /** Plain words, or null when the last check worked. */
  problem: string | null;
}

/** A price that waits for a person: the first one of an item from an outlet, or a big jump. */
export interface HeldPrice {
  id: string;
  sourceName: string;
  sourceUrl: string | null;
  value: number;
  selling: number | null;
  asOf: string;
  previous: number | null;
  reason: 'first' | 'jump';
}

export interface PriceItemInput {
  kind: PriceKind;
  name: string;
  code: string;
  unit: string;
  decimals: number;
  /** At most 5 of a kind. For a currency: whether any bank shows it there. */
  onHome: boolean;
  visible: boolean;
}

export interface PriceItem extends PriceItemInput {
  id: string;
  position: number;
  current: Price | null;
  held: HeldPrice[];
  /** Only for currencies: the newest price of each bank. Missing on a server where typed prices have no bank. */
  latest?: { sourceId: string; value: number; selling: number | null; asOf: string; typed?: boolean }[];
  problem: string | null;
}

/** A price that an admin types. It is live at once. */
export interface TypedPrice {
  value: number;
  selling?: number;
  asOf: string;
  /** Only for currencies: the bank it belongs to. Without it the server looks for `sourceName`, or adds a bank with that name. */
  sourceId?: string;
  sourceName: string;
  sourceUrl?: string;
}

export interface PricesAdmin {
  automatic: boolean;
  /** A round is going on now: ask again in a few seconds. */
  running: boolean;
  lastRunAt: string | null;
  problem: string | null;
  /** False when the server has no AI key. Plain tables are read all the same. */
  aiAvailable: boolean;
  aiReadyAt: string | null;
  sources: PriceSource[];
  items: PriceItem[];
}

/** The homepage ready to show: private and deleted items are already left out. */
export interface Homepage {
  blocks: HomeBlock[];
  stage: { video: Content; headline: string; summary: string; startSeconds: number; endSeconds: number | null } | null;
  nextVideos: Content[];
  /** Shown instead of `markets` when there are none. */
  board: Figure[];
  /** Missing on a server from before the prices. */
  markets?: MarketGroup[];
  five: { articleId: string; line: string }[];
  topStory: ArticleSummary | null;
  /** Visible topics in order; each part is null when there is nothing yet. */
  topics: { topic: Topic; video: Content | null; article: ArticleSummary | null; explainer: ArticleSummary | null }[];
  start: { level: LearnLevel; articles: ArticleSummary[] }[];
  voices: ArticleSummary[];
  videos: Content[];
}

export interface TopicPage {
  topic: Topic;
  figures: Figure[];
  /** Newest first; the first one leads. */
  articles: Page<ArticleSummary>;
  explainers: ArticleSummary[];
  videos: Content[];
}

export type SearchKind = 'stories' | 'videos' | 'lessons' | 'words' | 'prices' | 'topics';

/** `excerpt` is plain text around the first match, or empty when the title says it all. */
export type SearchHit =
  | { type: 'article'; article: ArticleSummary; excerpt: string }
  | { type: 'video'; video: Content; excerpt: string }
  | { type: 'term'; term: Term }
  | { type: 'price'; item: Omit<PricedItem, 'others'> }
  | { type: 'topic'; topic: Pick<Topic, 'slug' | 'name'> };

export interface SearchGroup {
  kind: SearchKind;
  /** All that were found. `results` has at most 20 of them, the best ones first. */
  total: number;
  results: SearchHit[];
}

/** The approval that lets the server read captions from the YouTube channel. */
export interface YouTubeConnection {
  /** off: the server has no Google settings. expired: it was approved, but Google no longer accepts it. */
  status: 'off' | 'not_connected' | 'connected' | 'expired';
  channelTitle: string | null;
  connectedAt: string | null;
}

export interface TranscriptDraft {
  text: string;
  /** Language code from YouTube, such as "en". */
  language: string;
  /** True when YouTube made the captions by machine, so names and figures need checking. */
  automatic: boolean;
}

export interface Api {
  // auth
  getCurrentUser(): Promise<CurrentUser | null>;
  onAuthChange(cb: (user: CurrentUser | null) => void): () => void;
  signUp(input: { email: string; password: string; displayName: string }): Promise<{ needsEmailConfirmation: boolean }>;
  signIn(input: { email: string; password: string }): Promise<void>;
  /** Which extra sign-in methods the server has switched on. Hide the button for any that are off. */
  getSignInOptions(): Promise<{ google: boolean }>;
  /**
   * Web: leaves the page for Google, then returns to /login?next=<next> with a session, or with an error in
   * the address. Creates the account on first use. `next` must be an in-app path. Not on native yet.
   */
  signInWithGoogle(next: string): Promise<void>;
  signOut(): Promise<void>;
  // public content: never returns private items, even to admins
  listPublicContent(cursor?: string): Promise<Page<Content>>;
  getPublicContent(id: string): Promise<Content | null>;
  /** Works for one hour, then ask again. Admins can also use it on private items, for previews. */
  getVideoUrl(content: Pick<Content, 'id' | 'videoPath'>): Promise<string>;
  /** Videos of one topic, newest first. */
  listTopicVideos(topic: TopicSlug, cursor?: string): Promise<Page<Content>>;
  getHomepage(): Promise<Homepage>;
  listTopics(): Promise<Topic[]>;
  getTopicPage(slug: string): Promise<TopicPage | null>;
  listArticles(filter: { kind?: ArticleKind; topic?: TopicSlug }, cursor?: string): Promise<Page<ArticleSummary>>;
  getArticle(id: string): Promise<Article | null>;
  /** Explainers in learning order, by level. */
  getLearnPath(): Promise<{ level: LearnLevel; articles: ArticleSummary[] }[]>;
  listTerms(): Promise<Term[]>;
  listFigures(): Promise<Figure[]>;
  /** Oldest first, at most the last 365 values. */
  getFigureHistory(id: string): Promise<FigureValue[]>;
  /** Null until the first rates have arrived. */
  getBankRates(): Promise<BankRates | null>;
  /** Everything public that has all the words. Groups without results are left out. */
  search(query: string): Promise<SearchGroup[]>;
  /** Every public page with its own address. Newest first, at most 5000. */
  listSitemap(): Promise<SitemapItem[]>;
  // engagement: everything that writes needs an account and rejects with `unauthorized` without one, except recordShare
  hasLiked(contentId: string): Promise<boolean>;
  setLiked(contentId: string, liked: boolean): Promise<{ liked: boolean; likeCount: number }>;
  recordShare(contentId: string): Promise<{ shareCount: number }>;
  /** Call when a public video starts to play. Needs no account. The server counts a repeat within 30 minutes only once. */
  recordView(contentId: string): Promise<void>;
  listComments(contentId: string, cursor?: string): Promise<Page<Comment>>;
  addComment(contentId: string, body: string): Promise<Comment>;
  deleteOwnComment(commentId: string): Promise<void>;
  reportComment(commentId: string, reason: string): Promise<void>;
  /** Hides that comment's author from the current session. */
  blockCommentAuthor(commentId: string): Promise<void>;
  // admin only
  adminListContent(cursor?: string): Promise<Page<Content>>;
  adminGetContent(id: string): Promise<Content | null>;
  adminCreateContent(input: ContentInput): Promise<Content>;
  adminUpdateContent(id: string, input: Partial<ContentInput>): Promise<Content>;
  adminSetVisibility(id: string, visibility: Visibility): Promise<Content>;
  adminDeleteContent(id: string): Promise<void>;
  adminUploadVideo(file: Blob, fileName: string, onProgress: (fraction: number) => void): UploadHandle;
  adminListReported(cursor?: string): Promise<Page<ReportedComment>>;
  adminSetCommentHidden(commentId: string, hidden: boolean): Promise<void>;
  adminDismissReports(commentId: string): Promise<void>;
  /** Stops that comment's author from commenting anywhere. */
  adminBanCommentAuthor(commentId: string): Promise<void>;
  adminGetYouTubeConnection(): Promise<YouTubeConnection>;
  /** A link for the channel's owner, who needs no account here. Works once; making a new one cancels the last. */
  adminCreateYouTubeInvite(): Promise<{ url: string; expiresAt: string }>;
  adminDisconnectYouTube(): Promise<void>;
  /** Reads the video's captions as text for the transcript field. Saves nothing: a person checks it first. */
  adminDraftTranscript(youtubeId: string): Promise<TranscriptDraft>;
  adminListArticles(filter: { kind?: ArticleKind; topic?: TopicSlug }, cursor?: string): Promise<Page<ArticleSummary>>;
  adminGetArticle(id: string): Promise<Article | null>;
  adminCreateArticle(input: ArticleInput): Promise<Article>;
  adminUpdateArticle(id: string, input: Partial<ArticleInput>): Promise<Article>;
  adminDeleteArticle(id: string): Promise<void>;
  /** Moves an explainer within its level. */
  adminOrderExplainers(level: LearnLevel, articleIds: string[]): Promise<void>;
  adminListTopics(): Promise<Topic[]>;
  adminUpdateTopic(slug: TopicSlug, input: Partial<Omit<Topic, 'slug'>>): Promise<Topic>;
  adminListWriters(): Promise<Writer[]>;
  adminSaveWriter(id: string | null, input: Omit<Writer, 'id'>): Promise<Writer>;
  /** Their articles stay, without a writer. */
  adminDeleteWriter(id: string): Promise<void>;
  adminSaveTerm(id: string | null, input: Omit<Term, 'id'>): Promise<Term>;
  adminDeleteTerm(id: string): Promise<void>;
  adminListFigures(): Promise<Figure[]>;
  adminSaveFigure(id: string | null, input: FigureInput): Promise<Figure>;
  adminGetRatesFeed(): Promise<RatesFeedStatus>;
  /** Fetches the rates now. */
  adminRefreshRates(): Promise<RatesFeedStatus>;
  // People. For superadmins only. A superadmin's own account and other superadmins cannot be changed here.
  /** Newest first. `search` looks in names and email addresses. */
  adminListMembers(options?: { search?: string; filter?: MemberFilter; cursor?: string }): Promise<Page<Member>>;
  adminSetMemberAdmin(id: string, isAdmin: boolean): Promise<Member>;
  /** Not possible for admins: take that role away first. */
  adminSetMemberBanned(id: string, isBanned: boolean): Promise<Member>;
  /** Deletes the account with its likes, comments, reports and blocks. Cannot be undone. Not possible for admins. */
  adminDeleteMember(id: string): Promise<void>;
  adminGetYouTubeFeed(): Promise<YouTubeFeedStatus>;
  /** Checks YouTube now. Problems are in the status, not thrown. */
  adminCheckYouTubeFeed(): Promise<YouTubeFeedStatus>;
  /** Turning it on also starts a check, without waiting for it. */
  adminSetYouTubeFeed(enabled: boolean): Promise<YouTubeFeedStatus>;
  // The newsroom: outlets, automatic drafts, and the review of everything that waits.
  adminListOutlets(): Promise<NewsOutlet[]>;
  /** Looks at the address before saving. A problem with reading it is in the answer, not thrown. */
  adminSaveOutlet(id: string | null, input: NewsOutletInput): Promise<NewsOutlet>;
  /** Drafts and articles made from its stories stay. */
  adminDeleteOutlet(id: string): Promise<void>;
  adminGetNewsroom(): Promise<NewsroomStatus>;
  adminSetNewsroom(input: { enabled?: boolean; dailyLimit?: number; extraTopics?: string[] }): Promise<NewsroomStatus>;
  /** Starts a round now and answers at once with running: true. */
  adminRunNewsroom(hours: FetchHours): Promise<NewsroomStatus>;
  /** Longest waiting last. */
  adminListReview(type?: ReviewItem['type'], cursor?: string): Promise<Page<ReviewItem>>;
  adminCountReview(): Promise<ReviewCounts>;
  /** Null when it no longer waits, for example because another admin was faster. */
  adminGetReviewItem(id: string): Promise<ReviewItem | null>;
  /** Makes it public as last saved. For articles, also puts it in that place on the live homepage and in its draft. */
  adminPublishReviewed(id: string, place?: { homePlace: HomePlace; fiveLine: string }): Promise<void>;
  /** An article draft is deleted, and its story is not drafted again. A video only leaves the list and stays private. */
  adminRejectReviewed(id: string): Promise<void>;
  adminDeleteFigure(id: string): Promise<void>;
  /** Replaces the value when one with the same time exists. */
  adminAddFigureValue(figureId: string, value: { asOf: string; value: number }): Promise<Figure>;
  adminDeleteFigureValue(valueId: string): Promise<void>;
  adminGetHomepage(): Promise<{ draft: HomepageSettings; published: HomepageSettings; publishedAt: string | null }>;
  adminSaveHomepageDraft(settings: HomepageSettings): Promise<void>;
  /** The draft as visitors would see it. */
  adminPreviewHomepage(): Promise<Homepage>;
  adminPublishHomepage(): Promise<void>;

  /** Every visible item with a price. Empty on a server from before the prices. */
  listPrices(): Promise<MarketGroup[]>;
  /** Oldest first, from the outlet that is shown. */
  getPriceHistory(itemId: string): Promise<{ asOf: string; value: number }[]>;
  // Every change below is followed by adminGetPrices, which has the result.
  adminGetPrices(): Promise<PricesAdmin>;
  adminSetPrices(input: { automatic: boolean }): Promise<void>;
  /** Starts reading the outlets and does not wait for the end. Everything without a kind. */
  adminRunPrices(kind?: PriceKind): Promise<void>;
  adminSavePriceSource(id: string | null, input: PriceSourceInput): Promise<void>;
  adminDeletePriceSource(id: string): Promise<void>;
  /** All ids of that kind. */
  adminOrderPriceSources(kind: PriceKind, ids: string[]): Promise<void>;
  /** The whole choice of currencies that a bank shows on the homepage. */
  adminSetBankItems(sourceId: string, itemIds: string[]): Promise<void>;
  /** A new item may bring its first price. Both are saved, or neither. */
  adminSavePriceItem(id: string | null, input: PriceItemInput & { price?: TypedPrice }): Promise<void>;
  adminDeletePriceItem(id: string): Promise<void>;
  /** All ids of that kind. */
  adminOrderPriceItems(kind: PriceKind, ids: string[]): Promise<void>;
  adminTypePrice(itemId: string, price: TypedPrice): Promise<void>;
  /** Makes held prices live, or throws them away. */
  adminApprovePrices(ids: string[]): Promise<void>;
  adminRejectPrices(ids: string[]): Promise<void>;
}
