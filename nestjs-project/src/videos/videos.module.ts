import { BullModule } from '@nestjs/bullmq';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuthModule } from '../auth/auth.module';
import { CategoriesModule } from '../categories/categories.module';
import { ChannelsModule } from '../channels/channels.module';
import searchConfig from '../config/search.config';
import { MediaModule } from '../media/media.module';
import { QUEUES } from '../queue/queue.constants';
import { StorageModule } from '../storage/storage.module';
import { ChannelVideosController } from './channel-videos.controller';
import { Video } from './entities/video.entity';
import { VideoReaction } from './entities/video-reaction.entity';
import { PublicVideoMapper } from './public-video.mapper';
import { SubscriptionFeedController } from './subscription-feed.controller';
import { ThumbnailUrlResolver } from './thumbnail-url.resolver';
import { VideoAccessService } from './video-access.service';
import { VideoListingService } from './video-listing.service';
import { VideoManagementService } from './video-management.service';
import { VideoProcessingQueue } from './video-processing.queue';
import { VideoReactionsController } from './video-reactions.controller';
import { VideoCountersService } from './video-counters.service';
import { VideoReactionsService } from './video-reactions.service';
import { VideoSearchService } from './video-search.service';
import { VideoThumbnailService } from './video-thumbnail.service';
import { VideoUploadService } from './video-upload.service';
import { VideoCatalogController } from './video-catalog.controller';
import { VideosController } from './videos.controller';
import { VideosService } from './videos.service';

@Module({
  imports: [
    ConfigModule.forFeature(searchConfig),
    TypeOrmModule.forFeature([Video, VideoReaction]),
    // Producer only — processors are registered exclusively in the worker (TD-03).
    BullModule.registerQueue({ name: QUEUES.VIDEO_PROCESSING }),
    // Provides JwtService for the optional-auth guard on GET :id and :id/stream (TD-04).
    AuthModule,
    // Resolves `category` slugs on PATCH /videos/:id.
    CategoriesModule,
    ChannelsModule,
    // FFmpeg re-encodes custom thumbnails in the API process (TD-06 bounded exception).
    MediaModule,
    StorageModule,
  ],
  controllers: [
    // Must precede VideosController: `GET /videos/search` has to be registered
    // before `GET /videos/:id`, or "search" is read as a video id (phase-07 TD-02).
    VideoCatalogController,
    VideosController,
    ChannelVideosController,
    VideoReactionsController,
    SubscriptionFeedController,
  ],
  providers: [
    VideoProcessingQueue,
    VideoUploadService,
    VideoAccessService,
    PublicVideoMapper,
    VideoSearchService,
    VideosService,
    VideoManagementService,
    ThumbnailUrlResolver,
    VideoThumbnailService,
    VideoListingService,
    VideoReactionsService,
    VideoCountersService,
  ],
  // VideoAccessService: read rule reused by view counting and comments.
  // VideoCountersService: comment_count deltas (CommentsModule) and view_count (ViewsModule).
  exports: [VideoProcessingQueue, VideoAccessService, VideoCountersService],
})
export class VideosModule {}
