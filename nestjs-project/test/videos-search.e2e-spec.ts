import request from 'supertest';
import { Channel } from '../src/channels/entities/channel.entity';
import { User } from '../src/users/entities/user.entity';
import type { Video } from '../src/videos/entities/video.entity';
import {
  createConfirmedUser,
  createVideosApp,
  resetVideosState,
  seedVideo,
  type VideosE2eContext,
} from './helpers/videos-e2e';

type ErrorBody = { error: string };
type PageBody = { items: { public_id: string }[]; next_cursor: string | null };

const OWNER = 'search_owner@example.com';
const PROG = 'search_prog@example.com';
const DAY_MS = 24 * 60 * 60 * 1000;
const CLIENT_IP = '203.0.113.7';

describe('videos-search', () => {
  let ctx: VideosE2eContext;

  const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);
  const seedEligible = (
    owner: string,
    title: string,
    publishedAt: Date,
    overrides: Partial<Video> = {},
  ) =>
    seedVideo(ctx, owner, {
      title,
      processing_status: 'ready',
      publication_status: 'published',
      visibility: 'public',
      published_at: publishedAt,
      ...overrides,
    });
  const search = (query: Record<string, string>) =>
    request(ctx.app.getHttpServer())
      .get('/videos/search')
      .set('X-Forwarded-For', CLIENT_IP)
      .query(query);

  describe('results and validation', () => {
    beforeAll(async () => {
      ctx = await createVideosApp();
    });

    afterAll(async () => {
      await ctx.app.close();
    });

    beforeEach(async () => {
      await resetVideosState(ctx);
      await createConfirmedUser(ctx.app, OWNER);
      await createConfirmedUser(ctx.app, PROG);
      const user = await ctx.dataSource.getRepository(User).findOneOrFail({
        where: { email: PROG },
        relations: { channel: true },
      });
      await ctx.dataSource
        .getRepository(Channel)
        .update(user.channel.id, { name: 'Canal Programação' });
    });

    // 1. Resultados e roteamento

    it('titulo-antes-de-canal', async () => {
      const titleHit = await seedEligible(
        OWNER,
        'Aulas de Programação',
        daysAgo(5),
      );
      const channelHit = await seedEligible(PROG, 'Vlog', daysAgo(1));

      const res = await search({ q: 'programacao' }).expect(200);
      const body = res.body as PageBody;

      expect(Object.keys(body).sort()).toEqual(['items', 'next_cursor']);
      expect(body.items.map((item) => item.public_id)).toEqual([
        titleHit.public_id,
        channelHit.public_id,
      ]);
    });

    it('search-nao-cai-em-videos-id', async () => {
      const res = await search({ q: 'ab' }).expect(200);

      expect(res.body).toEqual({ items: [], next_cursor: null });
    });

    // 2. Validação de entrada

    it('q-fora-dos-limites', async () => {
      const invalidQueries: Record<string, string>[] = [
        { q: 'a' },
        { q: 'x'.repeat(101) },
        { q: '   ' },
        {},
      ];
      for (const query of invalidQueries) {
        const res = await search(query).expect(400);
        expect((res.body as ErrorBody).error).toBe('VALIDATION_ERROR');
      }
    });

    it('categoria-desconhecida-e-cursor-do-catalogo', async () => {
      const unknown = await search({ q: 'ab', category: 'nao-existe' }).expect(
        404,
      );
      expect((unknown.body as ErrorBody).error).toBe('CATEGORY_NOT_FOUND');

      for (let i = 1; i <= 3; i++) {
        await seedEligible(OWNER, `clip ${i}`, daysAgo(i));
      }
      const catalog = await request(ctx.app.getHttpServer())
        .get('/videos')
        .query({ limit: 1 })
        .expect(200);
      const cursor = (catalog.body as PageBody).next_cursor as string;

      const res = await search({ q: 'ab', cursor }).expect(400);
      expect((res.body as ErrorBody).error).toBe('VALIDATION_ERROR');
    });
  });

  // 3. Limite por IP

  describe('per-IP limit', () => {
    const previous = {
      limit: process.env.SEARCH_RATE_LIMIT,
      ttl: process.env.SEARCH_RATE_TTL_SECONDS,
    };

    beforeAll(async () => {
      ctx = await createVideosApp({
        SEARCH_RATE_LIMIT: '2',
        SEARCH_RATE_TTL_SECONDS: '60',
      });
    });

    afterAll(async () => {
      await ctx.app.close();
      for (const [key, value] of [
        ['SEARCH_RATE_LIMIT', previous.limit],
        ['SEARCH_RATE_TTL_SECONDS', previous.ttl],
      ] as const) {
        if (value === undefined) delete process.env[key];
        else process.env[key] = value;
      }
    });

    beforeEach(async () => {
      await resetVideosState(ctx);
    });

    it('limite-proprio-da-busca', async () => {
      await search({ q: 'ab' }).expect(200);
      await search({ q: 'ab' }).expect(200);
      await search({ q: 'ab' }).expect(429);

      await request(ctx.app.getHttpServer())
        .get('/videos')
        .set('X-Forwarded-For', CLIENT_IP)
        .expect(200);
      await request(ctx.app.getHttpServer())
        .post('/auth/login')
        .set('X-Forwarded-For', CLIENT_IP)
        .send({ email: 'nobody@example.com', password: 'wrong-password' })
        .expect(401);
    });
  });
});
