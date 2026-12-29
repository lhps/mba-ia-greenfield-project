import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import commentsConfig from '../config/comments.config';

/** Outcome of `CommentRateLimiter.tryAcquire`. */
export type CommentQuotaAttempt =
  | { acquired: true; reservedAt: number }
  | { acquired: false; retryAfterSeconds: number };

/**
 * Per-user comment quota (phase-06 TD-06): at most `COMMENT_RATE_LIMIT` comments
 * per `COMMENT_RATE_TTL_SECONDS` sliding window, keyed by the JWT `sub` so changing
 * IPs does not reset it. A slot is reserved before the comment is created and
 * released if creation fails, so rejected attempts (400/404/409) never use up the
 * quota. In-memory, like the global throttler storage.
 */
@Injectable()
export class CommentRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    @Inject(commentsConfig.KEY)
    private readonly config: ConfigType<typeof commentsConfig>,
  ) {}

  /**
   * Checks the quota and, when there is room, reserves one slot in the same
   * synchronous step — so concurrent requests cannot all pass a check made
   * before any of them is recorded.
   */
  tryAcquire(userId: string, now = Date.now()): CommentQuotaAttempt {
    const recent = this.recentHits(userId, now);
    if (recent.length >= this.config.rateLimit) {
      const oldest = recent[recent.length - this.config.rateLimit];
      return {
        acquired: false,
        retryAfterSeconds: Math.max(
          1,
          Math.ceil((oldest + this.windowMs() - now) / 1000),
        ),
      };
    }
    this.hits.set(userId, [...recent, now]);
    return { acquired: true, reservedAt: now };
  }

  /** Gives back a slot reserved by `tryAcquire` whose comment was not created. */
  release(userId: string, reservedAt: number): void {
    const hits = this.hits.get(userId);
    if (!hits) return;
    const index = hits.indexOf(reservedAt);
    if (index === -1) return;
    const remaining = hits.filter((_, position) => position !== index);
    if (remaining.length === 0) this.hits.delete(userId);
    else this.hits.set(userId, remaining);
  }

  /** Forgets every recorded hit (test isolation). */
  reset(): void {
    this.hits.clear();
  }

  private recentHits(userId: string, now: number): number[] {
    const recent = (this.hits.get(userId) ?? []).filter(
      (at) => at > now - this.windowMs(),
    );
    if (recent.length === 0) this.hits.delete(userId);
    else this.hits.set(userId, recent);
    return recent;
  }

  private windowMs(): number {
    return this.config.rateTtlSeconds * 1000;
  }
}
