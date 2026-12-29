import type {
  Category,
  PresignedUrl,
  PublicVideo,
  PublicVideoPage,
  VideoDetail,
} from "@/lib/api/contracts";

export const FIXTURE_CHANNEL: VideoDetail["channel"] = {
  nickname: "pixel_point",
  name: "Pixel Point",
  subscriber_count: 1_250,
  is_subscribed: false,
};
export const FIXTURE_STORAGE_URL = "https://storage.test";

const FIXTURE_DESCRIPTION = [
  "In this video we build a full watch page from scratch.",
  "We cover the player controls, the info block and the suggestions sidebar.",
  "Timestamps:",
  "0:00 Intro",
  "1:20 Player",
  "3:45 Sidebar",
].join("\n");

const baseVideoDetail: VideoDetail = {
  public_id: "abcDEF12345",
  title: "Building a video watch page",
  description: FIXTURE_DESCRIPTION,
  category: { slug: "tecnologia", name: "Tecnologia" },
  file_name: "watch-page.mp4",
  processing_status: "ready",
  publication_status: "published",
  visibility: "public",
  published_at: "2026-10-20T12:00:00.000Z",
  duration_seconds: 296,
  width: 1920,
  height: 1080,
  thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/abcDEF12345.jpg`,
  created_at: "2026-10-19T09:00:00.000Z",
  view_count: 10_000,
  like_count: 320,
  comment_count: 12,
  my_reaction: null,
  channel: FIXTURE_CHANNEL,
};

export const buildVideoDetail = (overrides: Partial<VideoDetail> = {}): VideoDetail => ({
  ...baseVideoDetail,
  ...overrides,
});

// Owner's draft that is not playable yet (processing or failed).
export const buildDraftVideoDetail = (
  publicId: string,
  processingStatus: "processing" | "failed"
): VideoDetail =>
  buildVideoDetail({
    public_id: publicId,
    title: "My upcoming video",
    processing_status: processingStatus,
    publication_status: "draft",
    published_at: null,
    duration_seconds: null,
    width: null,
    height: null,
    thumbnail_url: null,
    view_count: 0,
    like_count: 0,
    comment_count: 0,
  });

const basePublicVideo: PublicVideo = {
  public_id: "suggest0001",
  title: "Suggested video 1",
  thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/suggest0001.jpg`,
  duration_seconds: 157,
  published_at: "2026-10-01T12:00:00.000Z",
  view_count: 1_200,
  channel: { nickname: FIXTURE_CHANNEL.nickname, name: FIXTURE_CHANNEL.name },
};

export const buildPublicVideo = (overrides: Partial<PublicVideo> = {}): PublicVideo => ({
  ...basePublicVideo,
  ...overrides,
});

// Deterministic sidebar list (12 = upstream list size).
export const buildSuggestionList = (count = 12): PublicVideo[] =>
  Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const id = `suggest${n.toString().padStart(4, "0")}`;
    return buildPublicVideo({
      public_id: id,
      title: `Suggested video ${n}`,
      thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/${id}.jpg`,
      duration_seconds: 120 + n * 37,
      view_count: 1_200 * n,
    });
  });

export const buildPresignedUrl = (
  publicId: string,
  kind: "videos" | "downloads" = "videos",
  overrides: Partial<PresignedUrl> = {}
): PresignedUrl => ({
  url: `${FIXTURE_STORAGE_URL}/${kind}/${publicId}.mp4?X-Amz-Signature=fixture`,
  expires_at: "2026-12-31T23:59:59.000Z",
  ...overrides,
});

// ─── Catalog, search and categories (GET /videos, /videos/search, /categories) ──

// Opaque keyset cursors; any other cursor value → 400 VALIDATION_ERROR (malformed cursor).
export const CATALOG_PAGE_2_CURSOR = "cursor-catalog-page-2";
export const SEARCH_PAGE_2_CURSOR = "cursor-search-page-2";
export const FAILING_NEXT_CURSOR = "cursor-failing-next";
export const THROTTLED_NEXT_CURSOR = "cursor-throttled-next";

// Reserved category slugs (listed by GET /categories, shared with E2E).
export const POPULATED_CATEGORY_SLUG = "educacao"; // a few videos, single page
export const EMPTY_CATEGORY_SLUG = "documentarios"; // { items: [], next_cursor: null }
export const FAILING_NEXT_CATEGORY_SLUG = "falha-proxima"; // next page alternates 500 / 200

// Reserved search terms (shared with E2E).
export const SEARCH_TERM = "react"; // two pages (24 + 6)
export const EMPTY_SEARCH_TERM = "sem-resultados"; // no results
export const THROTTLED_SEARCH_TERM = "throttled"; // first page → 429
export const THROTTLED_NEXT_SEARCH_TERM = "throttled-next"; // next page alternates 429 / 200

export const CATALOG_PAGE_SIZE = 24;

// Upstream seed (CreateCategories migration) plus the two reserved test categories, by name.
const SEED_CATEGORIES: Category[] = [
  { slug: "musica", name: "Música" },
  { slug: "jogos", name: "Jogos" },
  { slug: "educacao", name: "Educação" },
  { slug: "esportes", name: "Esportes" },
  { slug: "entretenimento", name: "Entretenimento" },
  { slug: "tecnologia", name: "Tecnologia" },
  { slug: "noticias", name: "Notícias" },
  { slug: "humor", name: "Humor" },
  { slug: "viagens", name: "Viagens" },
  { slug: "outros", name: "Outros" },
  { slug: EMPTY_CATEGORY_SLUG, name: "Documentários" },
  { slug: FAILING_NEXT_CATEGORY_SLUG, name: "Falha próxima" },
];

export const buildCategoryList = (): Category[] =>
  [...SEED_CATEGORIES].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));

// `count` videos with 11-char public_ids `${prefix}${n}`, newest first.
function videoSeries(prefix: string, titlePrefix: string, count: number): PublicVideo[] {
  const digits = 11 - prefix.length;
  return Array.from({ length: count }, (_, i) => {
    const n = i + 1;
    const id = `${prefix}${n.toString().padStart(digits, "0")}`;
    return buildPublicVideo({
      public_id: id,
      title: `${titlePrefix} ${n}`,
      thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/${id}.jpg`,
      duration_seconds: 90 + n * 23,
      published_at: new Date(Date.UTC(2026, 11, 28, 12) - n * 3_600_000).toISOString(),
      view_count: 300 * n,
    });
  });
}

const catalogVideos = videoSeries("catalog", "Catalog video", 30);
const searchVideos = videoSeries("react", "React video", 30);

function twoPages(videos: PublicVideo[], cursor: string | null, page2Cursor: string): PublicVideoPage {
  return cursor === page2Cursor
    ? { items: videos.slice(CATALOG_PAGE_SIZE), next_cursor: null }
    : { items: videos.slice(0, CATALOG_PAGE_SIZE), next_cursor: page2Cursor };
}

// GET /videos without a category: 24 newest + cursor, then the remaining 6.
export const buildCatalogPage = (cursor: string | null): PublicVideoPage =>
  twoPages(catalogVideos, cursor, CATALOG_PAGE_2_CURSOR);

// GET /videos?category={slug} for a known slug: a single short page (empty for the reserved empty slug).
export const buildCategoryPage = (slug: string): PublicVideoPage =>
  slug === EMPTY_CATEGORY_SLUG
    ? { items: [], next_cursor: null }
    : { items: videoSeries(slug.slice(0, 4), `${slug} video`, 3), next_cursor: null };

// Reserved failing-next category / throttled-next term: first page with a cursor, then a short last page.
export const buildFailingNextPage = (cursor: string | null): PublicVideoPage =>
  cursor === null
    ? { items: videoSeries("failnext", "Failing next video", 4), next_cursor: FAILING_NEXT_CURSOR }
    : { items: videoSeries("failpage", "Recovered video", 2), next_cursor: null };

export const buildThrottledNextPage = (cursor: string | null): PublicVideoPage =>
  cursor === null
    ? { items: videoSeries("thrnext", "Throttled next video", 4), next_cursor: THROTTLED_NEXT_CURSOR }
    : { items: videoSeries("thrpage", "Unthrottled video", 2), next_cursor: null };

// GET /videos/search?q={term}: the reserved term pages through 30 results; any other term
// matches catalog titles (case-insensitive) in a single page.
export const buildSearchPage = (term: string, cursor: string | null): PublicVideoPage => {
  if (term === SEARCH_TERM) return twoPages(searchVideos, cursor, SEARCH_PAGE_2_CURSOR);
  if (term === EMPTY_SEARCH_TERM) return { items: [], next_cursor: null };
  const needle = term.toLowerCase();
  return {
    items: catalogVideos.filter((video) => video.title.toLowerCase().includes(needle)),
    next_cursor: null,
  };
};
