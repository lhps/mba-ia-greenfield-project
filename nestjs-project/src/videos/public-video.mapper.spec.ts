import { Test } from '@nestjs/testing';
import type { Video } from './entities/video.entity';
import { PublicVideoMapper } from './public-video.mapper';
import { ThumbnailUrlResolver } from './thumbnail-url.resolver';

describe('PublicVideoMapper', () => {
  it('should build the public card with the resolved thumbnail and channel summary', async () => {
    const resolve = jest.fn().mockResolvedValue('https://cdn/thumb.jpg');
    const module = await Test.createTestingModule({
      providers: [
        PublicVideoMapper,
        { provide: ThumbnailUrlResolver, useValue: { resolve } },
      ],
    }).compile();
    const mapper = module.get(PublicVideoMapper);
    const video = {
      public_id: 'dQw4w9WgXcQ',
      title: 'Trip',
      thumbnail_key: 'thumbnails/v/1.jpg',
      duration_seconds: 2.04,
      published_at: new Date('2026-11-03T12:00:00.000Z'),
      view_count: 7,
      channel: { nickname: 'my-channel', name: 'My Channel' },
    } as unknown as Video;

    await expect(mapper.toPublicVideo(video)).resolves.toEqual({
      public_id: 'dQw4w9WgXcQ',
      title: 'Trip',
      thumbnail_url: 'https://cdn/thumb.jpg',
      duration_seconds: 2.04,
      published_at: '2026-11-03T12:00:00.000Z',
      view_count: 7,
      channel: { nickname: 'my-channel', name: 'My Channel' },
    });
    expect(resolve).toHaveBeenCalledWith('thumbnails/v/1.jpg');
  });
});
