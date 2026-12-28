import type { EntityManager, Repository } from 'typeorm';
import { Video } from './entities/video.entity';
import { VideoCountersService } from './video-counters.service';

describe('VideoCountersService', () => {
  const videos = { increment: jest.fn() };
  const service = new VideoCountersService(
    videos as unknown as Repository<Video>,
  );
  const manager = { increment: jest.fn(), decrement: jest.fn() };
  const em = manager as unknown as EntityManager;

  beforeEach(() => jest.clearAllMocks());

  it('should increment view_count atomically by one', async () => {
    await service.incrementViewCount('video-id');

    expect(videos.increment).toHaveBeenCalledWith(
      { id: 'video-id' },
      'view_count',
      1,
    );
  });

  it('should increment comment_count atomically on the given manager', async () => {
    await service.adjustCommentCount(em, 'video-id', 1);

    expect(manager.increment).toHaveBeenCalledWith(
      Video,
      { id: 'video-id' },
      'comment_count',
      1,
    );
    expect(manager.decrement).not.toHaveBeenCalled();
  });

  it('should decrement comment_count atomically on the given manager', async () => {
    await service.adjustCommentCount(em, 'video-id', -1);

    expect(manager.decrement).toHaveBeenCalledWith(
      Video,
      { id: 'video-id' },
      'comment_count',
      1,
    );
    expect(manager.increment).not.toHaveBeenCalled();
  });
});
