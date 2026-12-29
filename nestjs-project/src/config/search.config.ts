import { registerAs } from '@nestjs/config';

export default registerAs('search', () => ({
  /** Searches one client IP may run per window (phase-07 TD-07). */
  rateLimit: parseInt(process.env.SEARCH_RATE_LIMIT ?? '30', 10),
  rateTtlSeconds: parseInt(process.env.SEARCH_RATE_TTL_SECONDS ?? '60', 10),
}));
