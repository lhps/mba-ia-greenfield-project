import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { type Observable, tap } from 'rxjs';
import type { JwtPayload } from '../auth/auth.types';
import { CommentRateLimiter } from './comment-rate-limiter';

/**
 * Enforces the per-user comment quota around comment creation: rejects with 429
 * (`Retry-After`) once the quota is used up, and records a hit only after the
 * handler succeeds, so invalid bodies, missing videos and other rejected attempts
 * do not count. Runs after the global `JwtAuthGuard` has set `request.user`.
 */
@Injectable()
export class CommentRateLimitInterceptor implements NestInterceptor {
  constructor(private readonly limiter: CommentRateLimiter) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const userId = http.getRequest<{ user: JwtPayload }>().user.sub;

    const retryAfter = this.limiter.retryAfterSeconds(userId);
    if (retryAfter > 0) {
      http.getResponse<Response>().setHeader('Retry-After', retryAfter);
      throw new ThrottlerException();
    }

    return next.handle().pipe(tap(() => this.limiter.record(userId)));
  }
}
