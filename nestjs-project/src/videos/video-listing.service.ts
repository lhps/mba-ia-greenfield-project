import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type SelectQueryBuilder } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import { ChannelsService } from '../channels/channels.service';
import type { PanelVideoDto, PanelVideoPageDto } from './dto/panel-video.dto';
import type {
  PublicVideoDto,
  PublicVideoPageDto,
} from './dto/public-video.dto';
import { Video } from './entities/video.entity';
import {
  decodeCursor,
  encodeCursor,
  type PublicationCursor,
} from './pagination-cursor.util';
import { PublicVideoMapper } from './public-video.mapper';
import { ThumbnailUrlResolver } from './thumbnail-url.resolver';
import {
  PROCESSING_STATUS,
  PUBLICATION_STATUS,
  SUGGESTIONS_LIMIT,
  VISIBILITY,
} from './videos.constants';

/** Raw alias carrying the exact (microsecond) `published_at` used to build cursors. */
const CURSOR_PUBLISHED_AT = 'cursor_published_at';

/** Read-side video lists: owner panel (offset) and public listings (keyset cursor) — TD-09. */
@Injectable()
export class VideoListingService {
  constructor(
    @InjectRepository(Video)
    private readonly videos: Repository<Video>,
    private readonly channels: ChannelsService,
    private readonly categories: CategoriesService,
    private readonly thumbnails: ThumbnailUrlResolver,
    private readonly publicVideos: PublicVideoMapper,
  ) {}

  /** Every video of the caller's channel, any status, newest first (TD-09 offset pagination). */
  async listOwn(
    userId: string,
    page: number,
    perPage: number,
  ): Promise<PanelVideoPageDto> {
    const channel = await this.channels.findByUserId(userId);
    if (!channel) throw new Error(`User ${userId} has no channel`);

    const [videos, total] = await this.videos.findAndCount({
      where: { channel_id: channel.id },
      order: { created_at: 'DESC', public_id: 'DESC' },
      skip: (page - 1) * perPage,
      take: perPage,
    });

    const items = await Promise.all(
      videos.map((video) => this.toPanelVideo(video)),
    );
    return { items, page, per_page: perPage, total };
  }

  /**
   * Public channel listing (TD-04 revision, TD-09): only published + public +
   * ready videos — never drafts or unlisted, not even for the owner — newest
   * `published_at` first with `public_id` as the unique tie-breaker. Keyset
   * pagination over the `(published_at, public_id)` tuple; one extra row is
   * fetched to know whether a next page exists.
   */
  async listPublicByChannel(
    nickname: string,
    cursor: string | undefined,
    limit: number,
  ): Promise<PublicVideoPageDto> {
    const after = cursor === undefined ? null : decodeCursor(cursor);
    const channel = await this.channels.findByNicknameOrFail(nickname);
    return this.listPublicPage(
      (query) =>
        query.where('video.channel_id = :channelId', { channelId: channel.id }),
      after,
      limit,
    );
  }

  /**
   * Home catalog (phase-07 TD-01, TD-02): the public listing's filters, order
   * and cursor across every channel, optionally narrowed to one category slug.
   * An unknown slug throws `CATEGORY_NOT_FOUND` instead of returning an empty page.
   */
  async listPublicCatalog(
    categorySlug: string | undefined,
    cursor: string | undefined,
    limit: number,
  ): Promise<PublicVideoPageDto> {
    const after = cursor === undefined ? null : decodeCursor(cursor);
    if (categorySlug === undefined) {
      return this.listPublicPage((query) => query, after, limit);
    }
    const category = await this.categories.findBySlugOrFail(categorySlug);
    return this.listPublicPage(
      (query) =>
        query.where('video.category_id = :categoryId', {
          categoryId: category.id,
        }),
      after,
      limit,
    );
  }

  /**
   * Subscriptions feed (phase-06 TD-09): the public listing's filters, order and
   * cursor, across every channel the caller follows. Empty when following nobody.
   */
  async listSubscriptionFeed(
    userId: string,
    cursor: string | undefined,
    limit: number,
  ): Promise<PublicVideoPageDto> {
    const after = cursor === undefined ? null : decodeCursor(cursor);
    return this.listPublicPage(
      (query) =>
        query.where(
          'video.channel_id IN (SELECT s.channel_id FROM subscriptions s WHERE s.user_id = :userId)',
          { userId },
        ),
      after,
      limit,
    );
  }

  /**
   * One keyset page of published, public and ready videos within `scope`,
   * newest `published_at` first (`public_id` breaks ties) — TD-09.
   */
  private async listPublicPage(
    scope: (query: SelectQueryBuilder<Video>) => SelectQueryBuilder<Video>,
    after: PublicationCursor | null,
    limit: number,
  ): Promise<PublicVideoPageDto> {
    const query = scope(
      this.videos
        .createQueryBuilder('video')
        .innerJoinAndSelect('video.channel', 'channel')
        .addSelect(
          `to_char(video.published_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`,
          CURSOR_PUBLISHED_AT,
        ),
    )
      .andWhere('video.publication_status = :published', {
        published: PUBLICATION_STATUS.PUBLISHED,
      })
      .andWhere('video.visibility = :public', { public: VISIBILITY.PUBLIC })
      .andWhere('video.processing_status = :ready', {
        ready: PROCESSING_STATUS.READY,
      })
      .andWhere('video.published_at IS NOT NULL')
      .orderBy('video.published_at', 'DESC')
      .addOrderBy('video.public_id', 'DESC')
      .limit(limit + 1);

    if (after) {
      query.andWhere(
        '(video.published_at, video.public_id) < (CAST(:afterPublishedAt AS timestamptz), :afterPublicId)',
        {
          afterPublishedAt: after.published_at,
          afterPublicId: after.public_id,
        },
      );
    }

    const { entities, raw } =
      await query.getRawAndEntities<
        Record<typeof CURSOR_PUBLISHED_AT, string>
      >();
    const hasMore = entities.length > limit;
    const page = entities.slice(0, limit);

    const items = await Promise.all(
      page.map((video) => this.publicVideos.toPublicVideo(video)),
    );
    return {
      items,
      // Only a many-to-one join, so `raw[i]` is still the row of `entities[i]`.
      next_cursor: hasMore
        ? encodeCursor({
            published_at: raw[limit - 1][CURSOR_PUBLISHED_AT],
            public_id: page[limit - 1].public_id,
          })
        : null,
    };
  }

  /**
   * Watch-page sidebar (phase-05 TD-02): the most viewed eligible videos of
   * the current video's category (recency breaks ties), topped up with the
   * most recent eligible videos of other categories, up to SUGGESTIONS_LIMIT.
   * A current video without category (only the owner's own draft) gets the
   * most recent eligible videos of any category.
   */
  async listSuggestions(current: Video): Promise<PublicVideoDto[]> {
    const picked: Video[] = [];

    if (current.category_id) {
      picked.push(
        ...(await this.suggestionCandidates(current)
          .andWhere('video.category_id = :categoryId', {
            categoryId: current.category_id,
          })
          .orderBy('video.view_count', 'DESC')
          .addOrderBy('video.published_at', 'DESC')
          .addOrderBy('video.public_id', 'DESC')
          .limit(SUGGESTIONS_LIMIT)
          .getMany()),
      );
    }

    if (picked.length < SUGGESTIONS_LIMIT) {
      const fill = this.suggestionCandidates(current)
        .orderBy('video.published_at', 'DESC')
        .addOrderBy('video.public_id', 'DESC')
        .limit(SUGGESTIONS_LIMIT - picked.length);
      if (current.category_id) {
        // Every same-category candidate is already picked when the list is short.
        fill.andWhere('video.category_id IS DISTINCT FROM :categoryId', {
          categoryId: current.category_id,
        });
      }
      picked.push(...(await fill.getMany()));
    }

    return Promise.all(
      picked.map((video) => this.publicVideos.toPublicVideo(video)),
    );
  }

  /** Published + public + ready videos other than `current` — never drafts or unlisted. */
  private suggestionCandidates(current: Video): SelectQueryBuilder<Video> {
    return this.videos
      .createQueryBuilder('video')
      .innerJoinAndSelect('video.channel', 'channel')
      .where('video.publication_status = :published', {
        published: PUBLICATION_STATUS.PUBLISHED,
      })
      .andWhere('video.visibility = :public', { public: VISIBILITY.PUBLIC })
      .andWhere('video.processing_status = :ready', {
        ready: PROCESSING_STATUS.READY,
      })
      .andWhere('video.published_at IS NOT NULL')
      .andWhere('video.id != :currentId', { currentId: current.id });
  }

  private async toPanelVideo(video: Video): Promise<PanelVideoDto> {
    return {
      public_id: video.public_id,
      title: video.title,
      thumbnail_url: await this.thumbnails.resolve(video.thumbnail_key),
      processing_status: video.processing_status,
      publication_status: video.publication_status,
      visibility: video.visibility,
      published_at: video.published_at
        ? video.published_at.toISOString()
        : null,
      created_at: video.created_at.toISOString(),
      duration_seconds: video.duration_seconds,
      view_count: video.view_count,
      like_count: video.like_count,
      comment_count: video.comment_count,
    };
  }
}
