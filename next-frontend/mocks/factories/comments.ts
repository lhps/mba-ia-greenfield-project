import type { Comment, CommentPage } from "@/lib/api/contracts";
import { FIXTURE_CHANNEL } from "@/mocks/factories/videos";

// Author of every comment the logged-in fixture user writes (same channel as the session channelSlug).
export const FIXTURE_COMMENT_AUTHOR = {
  nickname: FIXTURE_CHANNEL.nickname,
  name: FIXTURE_CHANNEL.name,
};
const OTHER_AUTHOR = { nickname: "other_viewer", name: "Other Viewer" };

const uuid = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, "0")}`;

// Reserved comment ids (deterministic uuids, shared with E2E).
export const OWN_ROOT_NO_REPLIES_ID = uuid(1); // own root, reply_count 0 — DELETE removes it
export const OWN_ROOT_WITH_REPLY_ID = uuid(2); // own root, reply_count 1 — DELETE turns it into a placeholder
export const OTHER_ROOT_WITH_REPLIES_ID = uuid(3); // other author's root, reply_count 2 — DELETE → 403
export const MISSING_COMMENT_ID = uuid(999); // 404 COMMENT_NOT_FOUND everywhere

// Opaque keyset cursors; any other cursor value → 400 VALIDATION_ERROR (malformed cursor).
export const ROOTS_PAGE_2_CURSOR = "cursor-roots-page-2";

const baseComment: Comment = {
  id: uuid(100),
  parent_id: null,
  body: "Great video!",
  deleted: false,
  author: OTHER_AUTHOR,
  like_count: 0,
  reply_count: 0,
  my_reaction: null,
  created_at: "2026-12-01T12:00:00.000Z",
};

export const buildComment = (overrides: Partial<Comment> = {}): Comment => ({
  ...baseComment,
  ...overrides,
});

// Newest first: each root is one hour older than the previous one.
const rootAt = (hoursAgo: number) =>
  new Date(Date.UTC(2026, 11, 10, 12) - hoursAgo * 3_600_000).toISOString();

const rootsPage1: Comment[] = [
  buildComment({
    id: OWN_ROOT_NO_REPLIES_ID,
    author: FIXTURE_COMMENT_AUTHOR,
    body: "My own comment without replies.",
    like_count: 3,
    created_at: rootAt(0),
  }),
  buildComment({
    id: OWN_ROOT_WITH_REPLY_ID,
    author: FIXTURE_COMMENT_AUTHOR,
    body: "My own comment that got an answer.",
    like_count: 8,
    reply_count: 1,
    created_at: rootAt(1),
  }),
  buildComment({
    id: OTHER_ROOT_WITH_REPLIES_ID,
    body: "Loved the part about the player controls.",
    like_count: 42,
    reply_count: 2,
    created_at: rootAt(2),
  }),
  ...[4, 5, 6].map((n) =>
    buildComment({
      id: uuid(n),
      body: `Viewer comment ${n}.`,
      like_count: n,
      created_at: rootAt(n),
    })
  ),
];

const rootsPage2: Comment[] = [7, 8, 9].map((n) =>
  buildComment({
    id: uuid(n),
    body: `Older viewer comment ${n}.`,
    like_count: n,
    created_at: rootAt(n),
  })
);

export const buildRootsPage = (cursor: string | null): CommentPage =>
  cursor === ROOTS_PAGE_2_CURSOR
    ? { items: rootsPage2, next_cursor: null }
    : { items: rootsPage1, next_cursor: ROOTS_PAGE_2_CURSOR };

// Replies oldest first, one page (reply_count is small in every fixture).
export const buildRepliesPage = (root: Comment): CommentPage => ({
  items: Array.from({ length: root.reply_count }, (_, i) =>
    buildComment({
      // Reply ids: 1000 + root number × 10 + position (root 3 → replies …1031, …1032).
      id: uuid(1000 + Number(root.id.slice(-12)) * 10 + i + 1),
      parent_id: root.id,
      body: `Reply ${i + 1} to "${root.body}"`,
      like_count: i,
      created_at: new Date(Date.parse(root.created_at) + (i + 1) * 60_000).toISOString(),
    })
  ),
  next_cursor: null,
});

// Every fixture comment (roots of both pages + their replies) by id — resolves replies, reactions and deletes.
export const fixtureComments: ReadonlyMap<string, Comment> = new Map(
  [...rootsPage1, ...rootsPage2]
    .flatMap((root) => [root, ...buildRepliesPage(root).items])
    .map((c): [string, Comment] => [c.id, c])
);

// Deleted placeholder kept for its replies (TD-02 backend: body/author null, deleted true).
export const toPlaceholder = (comment: Comment): Comment => ({
  ...comment,
  body: null,
  author: null,
  deleted: true,
  like_count: 0,
  my_reaction: null,
});
