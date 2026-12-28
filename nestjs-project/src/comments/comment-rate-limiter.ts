import { Inject, Injectable } from '@nestjs/common';
import type { ConfigType } from '@nestjs/config';
import commentsConfig from '../config/comments.config';

/**
 * Per-user comment quota (phase-06 TD-06): at most `COMMENT_RATE_LIMIT` comments
 * per `COMMENT_RATE_TTL_SECONDS` sliding window, keyed by the JWT `sub` so changing
 * IPs does not reset it. Only created comments are recorded — rejected attempts
 * (400/404/409) never use up the quota. In-memory, like the global throttler storage.
 */
@Injectable()
export class CommentRateLimiter {
  private readonly hits = new Map<string, number[]>();

  constructor(
    @Inject(commentsConfig.KEY)
    private readonly config: ConfigType<typeof commentsConfig>,
  ) {}

  /** Seconds until the user may comment again; 0 when under the limit. */
  retryAfterSeconds(userId: string, now = Date.now()): number {
    const recent = this.recentHits(userId, now);
    if (recent.length < this.config.rateLimit) return 0;
    const oldest = recent[recent.length - this.config.rateLimit];
    return Math.max(1, Math.ceil((oldest + this.windowMs() - now) / 1000));
  }

  /** Records one created comment for the user. */
  record(userId: string, now = Date.now()): void {
    this.hits.set(userId, [...this.recentHits(userId, now), now]);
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
