import {
  type CallHandler,
  type ExecutionContext,
  Injectable,
  type NestInterceptor,
} from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import { catchError, type Observable, throwError } from 'rxjs';
import type { JwtPayload } from '../auth/auth.types';
import { CommentRateLimiter } from './comment-rate-limiter';

/**
 * Enforces the per-user comment quota around comment creation: atomically checks
 * and reserves a slot before the handler runs (429 with `Retry-After` once the
 * quota is used up), and releases the slot if the handler fails, so invalid
 * bodies, missing videos and other rejected attempts do not count. Runs after the
 * global `JwtAuthGuard` has set `request.user`.
 */
@Injectable()
export class CommentRateLimitInterceptor implements NestInterceptor {
  constructor(private readonly limiter: CommentRateLimiter) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = context.switchToHttp();
    const userId = http.getRequest<{ user: JwtPayload }>().user.sub;

    const attempt = this.limiter.tryAcquire(userId);
    if (!attempt.acquired) {
      http
        .getResponse<Response>()
        .setHeader('Retry-After', attempt.retryAfterSeconds);
      throw new ThrottlerException();
    }

    return next.handle().pipe(
      catchError((error: unknown) => {
        this.limiter.release(userId, attempt.reservedAt);
        return throwError(() => error);
      }),
    );
  }
}
