import { Controller, Get, Query } from '@nestjs/common';
import {
  ApiOperation,
  ApiResponse,
  ApiTags,
  getSchemaPath,
} from '@nestjs/swagger';
import { SkipThrottle, Throttle } from '@nestjs/throttler';
import { Public } from '../auth/decorators/public.decorator';
import { ApiErrorEnvelope } from '../common/openapi/api-error-envelope.dto';
import searchConfig from '../config/search.config';
import { CatalogVideosQueryDto } from './dto/catalog-videos-query.dto';
import { SearchVideosQueryDto } from './dto/search-videos-query.dto';
import { PublicVideoPageDto } from './dto/public-video.dto';
import { VideoListingService } from './video-listing.service';
import { VideoSearchService } from './video-search.service';

const errorSchema = { $ref: getSchemaPath(ApiErrorEnvelope) };

/**
 * Public catalog reads of the `videos` resource (phase-07): the home catalog
 * and search. Registered before `VideosController` so literal paths
 * such as `/videos/search` win over `/videos/:id`.
 */
@ApiTags('videos')
@Controller('videos')
export class VideoCatalogController {
  constructor(
    private readonly videoListing: VideoListingService,
    private readonly videoSearch: VideoSearchService,
  ) {}

  @Public()
  @SkipThrottle()
  @Get()
  @ApiOperation({
    summary: 'List the public video catalog',
    description:
      'Home grid: every published, public and ready video of every channel, newest ' +
      'published_at first, optionally filtered by category slug, with keyset pagination: ' +
      'pass the previous `next_cursor` as `cursor` (null on the last page). Not rate limited.',
  })
  @ApiResponse({ status: 200, type: PublicVideoPageDto })
  @ApiResponse({
    status: 400,
    description:
      'VALIDATION_ERROR — malformed cursor, invalid limit or empty category',
    schema: errorSchema,
  })
  @ApiResponse({
    status: 404,
    description: 'CATEGORY_NOT_FOUND — no category with this slug',
    schema: errorSchema,
  })
  async listCatalog(
    @Query() query: CatalogVideosQueryDto,
  ): Promise<PublicVideoPageDto> {
    return this.videoListing.listPublicCatalog(
      query.category,
      query.cursor,
      query.limit,
    );
  }

  @Public()
  // Per-route counter of the default throttler, so search never consumes the
  // auth quota; values read from the registerAs factory on each request (TD-07).
  @Throttle({
    default: {
      limit: () => searchConfig().rateLimit,
      ttl: () => searchConfig().rateTtlSeconds * 1000,
    },
  })
  @Get('search')
  @ApiOperation({
    summary: 'Search public videos by title and channel',
    description:
      'Published, public and ready videos whose title, channel name or channel nickname ' +
      'contains `q` (accent- and case-insensitive). Title matches come first, then ' +
      'channel-only matches, newest first in each group, with keyset pagination over a ' +
      'search-specific cursor. Rate limited per client IP (SEARCH_RATE_LIMIT per SEARCH_RATE_TTL_SECONDS).',
  })
  @ApiResponse({ status: 200, type: PublicVideoPageDto })
  @ApiResponse({
    status: 400,
    description:
      'VALIDATION_ERROR — q missing or outside 2–100 chars, malformed or non-search cursor, invalid limit or empty category',
    schema: errorSchema,
  })
  @ApiResponse({
    status: 404,
    description: 'CATEGORY_NOT_FOUND — no category with this slug',
    schema: errorSchema,
  })
  @ApiResponse({ status: 429, description: 'Too many searches from this IP' })
  async search(
    @Query() query: SearchVideosQueryDto,
  ): Promise<PublicVideoPageDto> {
    return this.videoSearch.search(
      query.q,
      query.category,
      query.cursor,
      query.limit,
    );
  }
}
