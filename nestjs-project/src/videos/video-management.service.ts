import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CategoriesService } from '../categories/categories.service';
import type { Category } from '../categories/entities/category.entity';
import {
  InvalidCategoryException,
  PublishRequirementsNotMetException,
  VideoNotReadyException,
} from '../common/exceptions/domain.exception';
import type { UpdateVideoDto } from './dto/update-video.dto';
import type { VideoDetailDto } from './dto/video-detail.dto';
import { Video } from './entities/video.entity';
import { VideoAccessService } from './video-access.service';
import { PROCESSING_STATUS, PUBLICATION_STATUS } from './videos.constants';
import { VideosService } from './videos.service';

/** Owner-side management of a video's information (Phase 04). */
@Injectable()
export class VideoManagementService {
  constructor(
    @InjectRepository(Video) private readonly videos: Repository<Video>,
    private readonly access: VideoAccessService,
    private readonly categories: CategoriesService,
    private readonly videosService: VideosService,
  ) {}

  /**
   * Partial edit by the owner. `category` is resolved by slug (unknown →
   * INVALID_CATEGORY); clearing it on a published video is rejected because a
   * published video must keep a category (TD-02). Nothing is persisted when a
   * rule fails.
   */
  async update(
    publicId: string,
    userId: string,
    dto: UpdateVideoDto,
  ): Promise<VideoDetailDto> {
    const video = await this.access.findOwnedOrFail(publicId, userId, {
      category: true,
    });

    const changes: Partial<Video> = {};
    if (dto.category !== undefined) {
      const category = await this.resolveCategory(video, dto.category);
      video.category = category;
      changes.category_id = category ? category.id : null;
    }
    if (dto.title !== undefined) changes.title = dto.title;
    if (dto.description !== undefined) changes.description = dto.description;
    if (dto.visibility !== undefined) changes.visibility = dto.visibility;

    await this.saveChanges(video, changes);
    return this.videosService.toVideoDetail(video, userId);
  }

  /**
   * Draft → published (TD-03). Requires a ready video with a category (TD-02).
   * `published_at` is set only on the first publication and kept afterwards;
   * an already published video is returned unchanged.
   */
  async publish(publicId: string, userId: string): Promise<VideoDetailDto> {
    const video = await this.access.findOwnedOrFail(publicId, userId, {
      category: true,
    });

    if (video.processing_status !== PROCESSING_STATUS.READY) {
      throw new VideoNotReadyException();
    }
    if (!video.category_id) {
      throw new PublishRequirementsNotMetException();
    }
    if (video.publication_status === PUBLICATION_STATUS.PUBLISHED) {
      return this.videosService.toVideoDetail(video, userId);
    }

    await this.saveChanges(video, {
      publication_status: PUBLICATION_STATUS.PUBLISHED,
      published_at: video.published_at ?? new Date(),
    });
    return this.videosService.toVideoDetail(video, userId);
  }

  /**
   * Published → draft (TD-03), keeping `published_at` so a later re-publish
   * preserves the first publication time. A draft is returned unchanged.
   */
  async unpublish(publicId: string, userId: string): Promise<VideoDetailDto> {
    const video = await this.access.findOwnedOrFail(publicId, userId, {
      category: true,
    });

    if (video.publication_status === PUBLICATION_STATUS.DRAFT) {
      return this.videosService.toVideoDetail(video, userId);
    }

    await this.saveChanges(video, {
      publication_status: PUBLICATION_STATUS.DRAFT,
    });
    return this.videosService.toVideoDetail(video, userId);
  }

  /**
   * Persists only the given columns and mirrors them onto the loaded entity.
   * Saving the whole entity would write back its stale social counters
   * (`like_count`, `comment_count`, ...), which other transactions change
   * with atomic deltas while this request runs.
   */
  private async saveChanges(
    video: Video,
    changes: Partial<Video>,
  ): Promise<void> {
    await this.videos.save({ id: video.id, ...changes });
    Object.assign(video, changes);
  }

  private async resolveCategory(
    video: Video,
    slug: string | null,
  ): Promise<Category | null> {
    if (slug === null) {
      if (video.publication_status === PUBLICATION_STATUS.PUBLISHED) {
        throw new PublishRequirementsNotMetException();
      }
      return null;
    }
    const category = await this.categories.findBySlug(slug);
    if (!category) throw new InvalidCategoryException();
    return category;
  }
}
