import request from 'supertest';
import { Category } from '../src/categories/entities/category.entity';
import type { Video } from '../src/videos/entities/video.entity';
import {
  createConfirmedUser,
  createVideosApp,
  resetVideosState,
  seedVideo,
  type VideosE2eContext,
} from './helpers/videos-e2e';

type ErrorBody = { error: string };
type CatalogItem = {
  public_id: string;
  published_at: string;
  channel: { nickname: string; name: string };
};
type CatalogBody = { items: CatalogItem[]; next_cursor: string | null };

const OWNER = 'catalog_owner@example.com';
const OTHER = 'catalog_other@example.com';
const DAY_MS = 24 * 60 * 60 * 1000;
const CARD_KEYS = [
  'channel',
  'duration_seconds',
  'public_id',
  'published_at',
  'thumbnail_url',
  'title',
  'view_count',
];

describe('videos-catalog', () => {
  let ctx: VideosE2eContext;
  let ownerToken: string;
  let musica: string;
  let jogos: string;

  beforeAll(async () => {
    ctx = await createVideosApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetVideosState(ctx);
    ownerToken = await createConfirmedUser(ctx.app, OWNER);
    await createConfirmedUser(ctx.app, OTHER);
    const categories = ctx.dataSource.getRepository(Category);
    musica = (await categories.findOneByOrFail({ slug: 'musica' })).id;
    jogos = (await categories.findOneByOrFail({ slug: 'jogos' })).id;
  });

  const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

  const seedEligible = (
    owner: string,
    publishedAt: Date,
    overrides: Partial<Video> = {},
  ) =>
    seedVideo(ctx, owner, {
      processing_status: 'ready',
      publication_status: 'published',
      visibility: 'public',
      published_at: publishedAt,
      category_id: musica,
      ...overrides,
    });

  const getCatalog = (query: Record<string, string | number> = {}) =>
    request(ctx.app.getHttpServer()).get('/videos').query(query);

  // 1. Catálogo e paginação

  it('lista-todos-os-canais-mais-novos-primeiro', async () => {
    for (let i = 0; i < 25; i++) {
      await seedEligible(i % 2 === 0 ? OWNER : OTHER, daysAgo(i + 1));
    }

    const res = await getCatalog().expect(200);
    const body = res.body as CatalogBody;

    expect(body.items).toHaveLength(24);
    expect(Object.keys(body.items[0]).sort()).toEqual(CARD_KEYS);
    const nicknames = new Set(body.items.map((item) => item.channel.nickname));
    expect(nicknames.size).toBe(2);
    const publishedAt = body.items.map((item) => item.published_at);
    expect(publishedAt).toEqual([...publishedAt].sort().reverse());
    expect(typeof body.next_cursor).toBe('string');
  });

  it('cursor-percorre-sem-repetir-nem-pular', async () => {
    const sameInstant = daysAgo(3);
    const seeded = [
      await seedEligible(OWNER, daysAgo(1)),
      await seedEligible(OTHER, daysAgo(2)),
      await seedEligible(OWNER, sameInstant),
      await seedEligible(OTHER, sameInstant),
      await seedEligible(OWNER, daysAgo(4)),
    ];
    const seen: string[] = [];
    const seenAt: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const res = await getCatalog(
        cursor === null ? { limit: 2 } : { limit: 2, cursor },
      ).expect(200);
      const body = res.body as CatalogBody;
      seen.push(...body.items.map((item) => item.public_id));
      seenAt.push(...body.items.map((item) => item.published_at));
      cursor = body.next_cursor;
      pages++;
    } while (cursor !== null && pages < 10);

    expect(seen).toHaveLength(seeded.length);
    expect(new Set(seen)).toEqual(new Set(seeded.map((v) => v.public_id)));
    expect(seenAt).toEqual([...seenAt].sort().reverse());
    expect(cursor).toBeNull();
  });

  // 2. Filtro por categoria

  it('filtra-por-slug-de-categoria', async () => {
    const music = await seedEligible(OWNER, daysAgo(1));
    await seedEligible(OTHER, daysAgo(2), { category_id: jogos });

    const res = await getCatalog({ category: 'musica' }).expect(200);

    expect(
      (res.body as CatalogBody).items.map((item) => item.public_id),
    ).toEqual([music.public_id]);
  });

  it('slug-desconhecido-e-entrada-invalida', async () => {
    const unknown = await getCatalog({ category: 'nao-existe' }).expect(404);
    expect((unknown.body as ErrorBody).error).toBe('CATEGORY_NOT_FOUND');

    const invalidQueries: Record<string, string | number>[] = [
      { cursor: 'abc' },
      { limit: 51 },
      { category: '' },
    ];
    for (const query of invalidQueries) {
      const res = await getCatalog(query).expect(400);
      expect((res.body as ErrorBody).error).toBe('VALIDATION_ERROR');
    }
  });

  // 3. Elegibilidade e limite

  it('inelegiveis-excluidos-e-sem-throttle', async () => {
    const eligible = await seedEligible(OWNER, daysAgo(1));
    await seedEligible(OWNER, daysAgo(2), { publication_status: 'draft' });
    await seedEligible(OWNER, daysAgo(3), { visibility: 'unlisted' });
    await seedEligible(OWNER, daysAgo(4), { processing_status: 'processing' });

    const res = await getCatalog()
      .set('Authorization', `Bearer ${ownerToken}`)
      .expect(200);
    expect(
      (res.body as CatalogBody).items.map((item) => item.public_id),
    ).toEqual([eligible.public_id]);

    for (let i = 0; i < 15; i++) {
      await getCatalog().expect(200);
    }
  });
});
