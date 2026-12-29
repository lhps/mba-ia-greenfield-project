import request from 'supertest';
import {
  createConfirmedUser,
  createVideosApp,
  resetVideosState,
  seedVideo,
  type VideosE2eContext,
} from './helpers/videos-e2e';

const OWNER = 'public_reads_owner@example.com';
/** Every SSR render reaches the API from the Next server, i.e. one shared client address. */
const SHARED_BFF_ADDRESS = '203.0.113.50';
/** Above the global throttler limit (10 req / 60 s). */
const REQUESTS = 12;

describe('public-reads-throttling', () => {
  let ctx: VideosE2eContext;
  let publicId: string;
  let nickname: string;

  beforeAll(async () => {
    ctx = await createVideosApp();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  beforeEach(async () => {
    await resetVideosState(ctx);
    const token = await createConfirmedUser(ctx.app, OWNER);
    const me = await request(ctx.app.getHttpServer())
      .get('/channels/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    nickname = (me.body as { nickname: string }).nickname;
    const video = await seedVideo(ctx, OWNER, {
      publication_status: 'published',
      published_at: new Date('2026-11-04T08:00:00Z'),
      processing_status: 'ready',
      video_key: 'videos/unused/video.mp4',
    });
    publicId = video.public_id;
  });

  async function statusesOf(path: string): Promise<number[]> {
    const statuses: number[] = [];
    for (let i = 0; i < REQUESTS; i++) {
      const res = await request(ctx.app.getHttpServer())
        .get(path)
        .set('X-Forwarded-For', SHARED_BFF_ADDRESS);
      statuses.push(res.status);
    }
    return statuses;
  }

  it.each([
    ['GET /videos/:id', () => `/videos/${publicId}`],
    ['GET /videos/:id/suggestions', () => `/videos/${publicId}/suggestions`],
    ['GET /videos/:id/stream', () => `/videos/${publicId}/stream`],
    ['GET /channels/:nickname', () => `/channels/${nickname}`],
    ['GET /channels/:nickname/videos', () => `/channels/${nickname}/videos`],
    ['GET /categories', () => '/categories'],
  ])(
    'should never rate-limit %s from one shared client address',
    async (_route, path) => {
      const statuses = await statusesOf(path());

      expect(statuses).toEqual(Array<number>(REQUESTS).fill(200));
    },
  );

  it('should still rate-limit an auth route from the same client address after public reads', async () => {
    await statusesOf(`/videos/${publicId}`);

    const loginFrom = () =>
      request(ctx.app.getHttpServer())
        .post('/auth/login')
        .set('X-Forwarded-For', SHARED_BFF_ADDRESS)
        .send({ email: 'nobody@example.com', password: 'password123' });
    for (let i = 0; i < 10; i++) {
      expect((await loginFrom()).status).toBe(401);
    }

    expect((await loginFrom()).status).toBe(429);
  });
});
