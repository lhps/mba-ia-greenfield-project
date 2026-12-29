import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { firstValueFrom, of, throwError } from 'rxjs';
import { CommentRateLimitInterceptor } from './comment-rate-limit.interceptor';
import type {
  CommentQuotaAttempt,
  CommentRateLimiter,
} from './comment-rate-limiter';

describe('CommentRateLimitInterceptor', () => {
  const RESERVED_AT = 1_700_000_000_000;
  const setHeader = jest.fn();
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'user-a' } }),
      getResponse: () => ({ setHeader }),
    }),
  } as unknown as ExecutionContext;
  let limiter: jest.Mocked<Pick<CommentRateLimiter, 'tryAcquire' | 'release'>>;
  let interceptor: CommentRateLimitInterceptor;

  beforeEach(() => {
    setHeader.mockClear();
    limiter = {
      tryAcquire: jest.fn<CommentQuotaAttempt, [string]>(() => ({
        acquired: true,
        reservedAt: RESERVED_AT,
      })),
      release: jest.fn(),
    };
    interceptor = new CommentRateLimitInterceptor(
      limiter as unknown as CommentRateLimiter,
    );
  });

  it('should reserve a slot for the JWT sub before calling the handler', () => {
    const handle = jest.fn(() => of({ id: 'comment-1' }));

    interceptor.intercept(context, { handle });

    expect(limiter.tryAcquire).toHaveBeenCalledWith('user-a');
    expect(limiter.tryAcquire.mock.invocationCallOrder[0]).toBeLessThan(
      handle.mock.invocationCallOrder[0],
    );
  });

  it('should keep the slot when the handler succeeds', async () => {
    const next: CallHandler = { handle: () => of({ id: 'comment-1' }) };

    await expect(
      firstValueFrom(interceptor.intercept(context, next)),
    ).resolves.toEqual({ id: 'comment-1' });
    expect(limiter.release).not.toHaveBeenCalled();
  });

  it('should release the reserved slot and rethrow when the handler fails', async () => {
    const failure = new Error('VIDEO_NOT_FOUND');
    const next: CallHandler = { handle: () => throwError(() => failure) };

    await expect(
      firstValueFrom(interceptor.intercept(context, next)),
    ).rejects.toBe(failure);
    expect(limiter.release).toHaveBeenCalledWith('user-a', RESERVED_AT);
  });

  it('should reject with 429 and Retry-After without calling the handler when the quota is used up', () => {
    limiter.tryAcquire.mockReturnValue({
      acquired: false,
      retryAfterSeconds: 42,
    });
    const handle = jest.fn();

    expect(() => interceptor.intercept(context, { handle })).toThrow(
      ThrottlerException,
    );
    expect(setHeader).toHaveBeenCalledWith('Retry-After', 42);
    expect(handle).not.toHaveBeenCalled();
    expect(limiter.release).not.toHaveBeenCalled();
  });
});
