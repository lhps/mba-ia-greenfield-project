import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import type { PublicVideoPageDto } from './dto/public-video.dto';
import { Video } from './entities/video.entity';
import { escapeLikePattern } from './like-pattern.util';
import { PublicVideoMapper } from './public-video.mapper';
import {
  decodeSearchCursor,
  encodeSearchCursor,
  type SearchTier,
} from './search-cursor.util';
import {
  PROCESSING_STATUS,
  PUBLICATION_STATUS,
  VISIBILITY,
} from './videos.constants';

/** Raw aliases carrying the exact (microsecond) `published_at` and the computed tier. */
const CURSOR_PUBLISHED_AT = 'cursor_published_at';
const CURSOR_TIER = 'cursor_tier';

/** Accent- and case-insensitive containment over an indexed column (phase-07 TD-03). */
const matches = (column: string) =>
  `immutable_unaccent(lower(${column})) ILIKE immutable_unaccent(lower(:pattern))`;
const TITLE_MATCH = matches('video.title');
const CHANNEL_MATCH = `(${matches('channel.name')} OR ${matches('channel.nickname')})`;
/** 0 = title matched, 1 = only the channel matched (phase-07 TD-05). */
const TIER = `(CASE WHEN ${TITLE_MATCH} THEN 0 ELSE 1 END)`;

/**
 * Search by title and channel (phase-07 TD-03, TD-04, TD-05): published,
 * public and ready videos whose title, channel name or channel nickname
 * contains the term; title matches first, then channel-only matches, newest
 * first inside each tier, with an exact keyset over `(tier, published_at, public_id)`.
 */
@Injectable()
export class VideoSearchService {
  constructor(
    @InjectRepository(Video)
    private readonly videos: Repository<Video>,
    private readonly categories: CategoriesService,
    private readonly publicVideos: PublicVideoMapper,
  ) {}

  async search(
    term: string,
    categorySlug: string | undefined,
    cursor: string | undefined,
    limit: number,
  ): Promise<PublicVideoPageDto> {
    const after = cursor === undefined ? null : decodeSearchCursor(cursor);
    const category =
      categorySlug === undefined
        ? null
        : await this.categories.findBySlugOrFail(categorySlug);

    const query = this.videos
      .createQueryBuilder('video')
      .innerJoinAndSelect('video.channel', 'channel')
      .addSelect(
        `to_char(video.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
        CURSOR_PUBLISHED_AT,
      )
      .addSelect(TIER, CURSOR_TIER)
      .where('video.publication_status = :published', {
        published: PUBLICATION_STATUS.PUBLISHED,
      })
      .andWhere('video.visibility = :public', { public: VISIBILITY.PUBLIC })
      .andWhere('video.processing_status = :ready', {
        ready: PROCESSING_STATUS.READY,
      })
      .andWhere('video.published_at IS NOT NULL')
      .andWhere(`(${TITLE_MATCH} OR ${CHANNEL_MATCH})`)
      .setParameter('pattern', `%${escapeLikePattern(term)}%`)
      .orderBy(TIER, 'ASC')
      .addOrderBy('video.published_at', 'DESC')
      .addOrderBy('video.public_id', 'DESC')
      .limit(limit + 1);

    if (category) {
      query.andWhere('video.category_id = :categoryId', {
        categoryId: category.id,
      });
    }
    if (after) {
      query.andWhere(
        `(${TIER} > :afterTier OR (${TIER} = :afterTier AND (video.published_at, video.public_id) < (CAST(:afterPublishedAt AS timestamptz), :afterPublicId)))`,
        {
          afterTier: after.tier,
          afterPublishedAt: after.published_at,
          afterPublicId: after.public_id,
        },
      );
    }

    const { entities, raw } =
      await query.getRawAndEntities<
        Record<typeof CURSOR_PUBLISHED_AT | typeof CURSOR_TIER, string | number>
      >();
    const hasMore = entities.length > limit;
    const page = entities.slice(0, limit);

    const items = await Promise.all(
      page.map((video) => this.publicVideos.toPublicVideo(video)),
    );
    const last = raw[limit - 1];
    return {
      items,
      // Only a many-to-one join, so `raw[i]` is still the row of `entities[i]`.
      next_cursor: hasMore
        ? encodeSearchCursor({
            tier: Number(last[CURSOR_TIER]) as SearchTier,
            published_at: String(last[CURSOR_PUBLISHED_AT]),
            public_id: page[limit - 1].public_id,
          })
        : null,
    };
  }
}
