import type { CallHandler, ExecutionContext } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import { firstValueFrom, of, throwError } from 'rxjs';
import { CommentRateLimitInterceptor } from './comment-rate-limit.interceptor';
import type { CommentRateLimiter } from './comment-rate-limiter';

describe('CommentRateLimitInterceptor', () => {
  const setHeader = jest.fn();
  const context = {
    switchToHttp: () => ({
      getRequest: () => ({ user: { sub: 'user-a' } }),
      getResponse: () => ({ setHeader }),
    }),
  } as unknown as ExecutionContext;
  let limiter: jest.Mocked<
    Pick<CommentRateLimiter, 'retryAfterSeconds' | 'record'>
  >;
  let interceptor: CommentRateLimitInterceptor;

  beforeEach(() => {
    setHeader.mockClear();
    limiter = {
      retryAfterSeconds: jest.fn<number, [string]>(() => 0),
      record: jest.fn(),
    };
    interceptor = new CommentRateLimitInterceptor(
      limiter as unknown as CommentRateLimiter,
    );
  });

  it('should record a hit for the JWT sub after the handler succeeds', async () => {
    const next: CallHandler = { handle: () => of({ id: 'comment-1' }) };

    await firstValueFrom(interceptor.intercept(context, next));

    expect(limiter.record).toHaveBeenCalledWith('user-a');
  });

  it('should not record a hit when the handler fails', async () => {
    const next: CallHandler = {
      handle: () => throwError(() => new Error('VIDEO_NOT_FOUND')),
    };

    await expect(
      firstValueFrom(interceptor.intercept(context, next)),
    ).rejects.toThrow('VIDEO_NOT_FOUND');
    expect(limiter.record).not.toHaveBeenCalled();
  });

  it('should reject with 429 and Retry-After without calling the handler when the quota is used up', () => {
    limiter.retryAfterSeconds.mockReturnValue(42);
    const handle = jest.fn();

    expect(() => interceptor.intercept(context, { handle })).toThrow(
      ThrottlerException,
    );
    expect(setHeader).toHaveBeenCalledWith('Retry-After', 42);
    expect(handle).not.toHaveBeenCalled();
  });
});
