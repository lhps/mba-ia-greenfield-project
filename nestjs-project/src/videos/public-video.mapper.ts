import { Injectable } from '@nestjs/common';
import type { PublicVideoDto } from './dto/public-video.dto';
import type { Video } from './entities/video.entity';
import { ThumbnailUrlResolver } from './thumbnail-url.resolver';

/** Builds the public listing card shared by catalog, channel, feed, suggestions and search. */
@Injectable()
export class PublicVideoMapper {
  constructor(private readonly thumbnails: ThumbnailUrlResolver) {}

  /** `video` must have `channel` loaded and a non-null `published_at` (listing queries guarantee both). */
  async toPublicVideo(video: Video): Promise<PublicVideoDto> {
    return {
      public_id: video.public_id,
      title: video.title,
      thumbnail_url: await this.thumbnails.resolve(video.thumbnail_key),
      duration_seconds: video.duration_seconds,
      published_at: (video.published_at as Date).toISOString(),
      view_count: video.view_count,
      channel: { nickname: video.channel.nickname, name: video.channel.name },
    };
  }
}
