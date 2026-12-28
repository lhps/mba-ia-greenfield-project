import { CommentRateLimiter } from './comment-rate-limiter';

describe('CommentRateLimiter', () => {
  const T0 = 1_700_000_000_000;
  let limiter: CommentRateLimiter;

  beforeEach(() => {
    limiter = new CommentRateLimiter({ rateLimit: 2, rateTtlSeconds: 60 });
  });

  it('should allow a user under the limit', () => {
    limiter.record('user-a', T0);

    expect(limiter.retryAfterSeconds('user-a', T0 + 1)).toBe(0);
  });

  it('should block a user at the limit until the oldest hit leaves the window', () => {
    limiter.record('user-a', T0);
    limiter.record('user-a', T0 + 10_000);

    expect(limiter.retryAfterSeconds('user-a', T0 + 20_000)).toBe(40);
    expect(limiter.retryAfterSeconds('user-a', T0 + 60_001)).toBe(0);
  });

  it('should keep separate quotas per user', () => {
    limiter.record('user-a', T0);
    limiter.record('user-a', T0);

    expect(limiter.retryAfterSeconds('user-b', T0)).toBe(0);
  });

  it('should forget every hit on reset', () => {
    limiter.record('user-a', T0);
    limiter.record('user-a', T0);

    limiter.reset();

    expect(limiter.retryAfterSeconds('user-a', T0)).toBe(0);
  });
});
