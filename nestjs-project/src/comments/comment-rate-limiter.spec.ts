import { CommentRateLimiter } from './comment-rate-limiter';

describe('CommentRateLimiter', () => {
  const T0 = 1_700_000_000_000;
  let limiter: CommentRateLimiter;

  beforeEach(() => {
    limiter = new CommentRateLimiter({ rateLimit: 2, rateTtlSeconds: 60 });
  });

  it('should reserve a slot for a user under the limit', () => {
    expect(limiter.tryAcquire('user-a', T0)).toEqual({
      acquired: true,
      reservedAt: T0,
    });
  });

  it('should refuse once the reserved slots reach the limit, without reserving another', () => {
    limiter.tryAcquire('user-a', T0);
    limiter.tryAcquire('user-a', T0 + 10_000);

    expect(limiter.tryAcquire('user-a', T0 + 20_000)).toEqual({
      acquired: false,
      retryAfterSeconds: 40,
    });
    expect(limiter.tryAcquire('user-a', T0 + 20_000)).toEqual({
      acquired: false,
      retryAfterSeconds: 40,
    });
  });

  it('should grant exactly `limit` of many back-to-back attempts', () => {
    const attempts = Array.from({ length: 7 }, () =>
      limiter.tryAcquire('user-a', T0),
    );

    expect(attempts.filter((attempt) => attempt.acquired)).toHaveLength(2);
  });

  it('should allow the user again once the oldest slot leaves the window', () => {
    limiter.tryAcquire('user-a', T0);
    limiter.tryAcquire('user-a', T0 + 10_000);

    expect(limiter.tryAcquire('user-a', T0 + 60_001).acquired).toBe(true);
  });

  it('should free a slot on release', () => {
    limiter.tryAcquire('user-a', T0);
    const second = limiter.tryAcquire('user-a', T0 + 1);
    if (!second.acquired) throw new Error('expected a reserved slot');

    limiter.release('user-a', second.reservedAt);

    expect(limiter.tryAcquire('user-a', T0 + 2).acquired).toBe(true);
  });

  it('should release only one slot when several share the same timestamp', () => {
    limiter.tryAcquire('user-a', T0);
    limiter.tryAcquire('user-a', T0);

    limiter.release('user-a', T0);

    expect(limiter.tryAcquire('user-a', T0).acquired).toBe(true);
    expect(limiter.tryAcquire('user-a', T0).acquired).toBe(false);
  });

  it('should ignore a release with nothing reserved', () => {
    limiter.release('user-a', T0);

    expect(limiter.tryAcquire('user-a', T0).acquired).toBe(true);
  });

  it('should keep separate quotas per user', () => {
    limiter.tryAcquire('user-a', T0);
    limiter.tryAcquire('user-a', T0);

    expect(limiter.tryAcquire('user-b', T0).acquired).toBe(true);
  });

  it('should forget every hit on reset', () => {
    limiter.tryAcquire('user-a', T0);
    limiter.tryAcquire('user-a', T0);

    limiter.reset();

    expect(limiter.tryAcquire('user-a', T0).acquired).toBe(true);
  });
});
