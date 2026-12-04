import { Injectable } from '@nestjs/common';
import type { EntityManager } from 'typeorm';
import { Video } from './entities/video.entity';

/**
 * Videos-owned writes to a video's denormalized counters that other domains
 * change inside their own transactions (phase-06 TD-02). Always an atomic
 * `col = col ± n`, never a read-modify-write.
 */
@Injectable()
export class VideoCountersService {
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
