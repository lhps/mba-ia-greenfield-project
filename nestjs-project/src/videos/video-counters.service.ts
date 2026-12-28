import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, type EntityManager } from 'typeorm';
import { Video } from './entities/video.entity';

/**
 * Videos-owned writes to a video's denormalized counters that other domains
 * change (phase-06 TD-02), inside their own transactions when they pass a
 * manager. Always an atomic `col = col ± n`, never a read-modify-write.
 */
@Injectable()
export class VideoCountersService {
  constructor(
    @InjectRepository(Video) private readonly videos: Repository<Video>,
  ) {}

  /** Counts one view on `videos.view_count` (phase-05 TD-01; no transaction needed). */
  async incrementViewCount(videoId: string): Promise<void> {
    await this.videos.increment({ id: videoId }, 'view_count', 1);
  }

  /** Applies a comment created (+1) or deleted (-1) to `videos.comment_count`. */
  async adjustCommentCount(
    manager: EntityManager,
    videoId: string,
    delta: 1 | -1,
  ): Promise<void> {
    if (delta > 0) {
      await manager.increment(Video, { id: videoId }, 'comment_count', delta);
    } else {
      await manager.decrement(Video, { id: videoId }, 'comment_count', -delta);
    }
  }
}
