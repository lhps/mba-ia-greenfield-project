import { ConfigModule } from '@nestjs/config';
import { Test, type TestingModule } from '@nestjs/testing';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { RefreshToken } from '../auth/entities/refresh-token.entity';
import { VerificationToken } from '../auth/entities/verification-token.entity';
import { CategoriesModule } from '../categories/categories.module';
import { Category } from '../categories/entities/category.entity';
import { Channel } from '../channels/entities/channel.entity';
import { Subscription } from '../channels/entities/subscription.entity';
import authConfig from '../config/auth.config';
import storageConfig from '../config/storage.config';
import uploadConfig from '../config/upload.config';
import { StorageModule } from '../storage/storage.module';
import {
  cleanAllTables,
  createTestDataSource,
} from '../test/create-test-data-source';
import { ensureSearchSqlObjects } from '../test/ensure-search-sql';
import { User } from '../users/entities/user.entity';
import { Video } from './entities/video.entity';
import { generatePublicId } from './public-id.util';
import { PublicVideoMapper } from './public-video.mapper';
import { ThumbnailUrlResolver } from './thumbnail-url.resolver';
import { VideoSearchService } from './video-search.service';

describe('VideoSearchService (integration)', () => {
  let module: TestingModule;
  let service: VideoSearchService;
  let dataSource: DataSource;
  let alphaChannelId: string;
  let progChannelId: string;

  beforeAll(async () => {
    module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          load: [storageConfig, uploadConfig, authConfig],
        }),
        TypeOrmModule.forRoot(
          createTestDataSource(
            [
              User,
              Channel,
              RefreshToken,
              VerificationToken,
              Video,
              Category,
              Subscription,
            ],
            { synchronize: false },
          ).options,
        ),
        TypeOrmModule.forFeature([Video]),
        CategoriesModule,
        StorageModule,
      ],
      providers: [VideoSearchService, PublicVideoMapper, ThumbnailUrlResolver],
    }).compile();
    service = module.get(VideoSearchService);
    dataSource = module.get(DataSource);
    await ensureSearchSqlObjects(dataSource);
  });

  afterAll(async () => {
    await module.close();
  });

  async function createChannel(nickname: string, name: string) {
    const user = await dataSource
      .getRepository(User)
      .save({ email: `${nickname}@example.com`, password: 'hashed' });
    const channel = await dataSource
      .getRepository(Channel)
      .save({ name, nickname, user_id: user.id });
    return channel.id;
  }

  beforeEach(async () => {
    await cleanAllTables(dataSource);
    alphaChannelId = await createChannel('alpha_videos', 'Alpha Videos');
    progChannelId = await createChannel('devtube', 'Canal Programação');
  });

  /** Published + public + ready unless overridden. */
  function seed(
    channelId: string,
    title: string,
    publishedAt: string,
    overrides: Partial<Video> = {},
  ): Promise<Video> {
    const repository = dataSource.getRepository(Video);
    return repository.save(
      repository.create({
        channel_id: channelId,
        public_id: generatePublicId(),
        file_name: 'clip.mov',
        title,
        file_size: 1024,
        content_type: 'video/quicktime',
        original_key: 'unused',
        processing_status: 'ready',
        publication_status: 'published',
        visibility: 'public',
        published_at: new Date(publishedAt),
        ...overrides,
      }),
    );
  }

  const ids = (page: { items: { public_id: string }[] }) =>
    page.items.map((item) => item.public_id);

  it('should match titles ignoring accents and case', async () => {
    const video = await seed(
      alphaChannelId,
      'Aulas de Programação',
      '2026-11-01T10:00:00Z',
    );
    await seed(alphaChannelId, 'Receitas', '2026-11-02T10:00:00Z');

    for (const term of ['programacao', 'PROG', 'Programação']) {
      const page = await service.search(term, undefined, undefined, 24);
      expect(ids(page)).toEqual([video.public_id]);
    }
  });

  it('should match by channel name and by channel nickname', async () => {
    const video = await seed(
      progChannelId,
      'Hello world',
      '2026-11-01T10:00:00Z',
    );

    expect(
      ids(await service.search('canal prog', undefined, undefined, 24)),
    ).toEqual([video.public_id]);
    expect(
      ids(await service.search('devtu', undefined, undefined, 24)),
    ).toEqual([video.public_id]);
  });

  it('should list title matches before channel-only matches, newest first in each tier', async () => {
    const olderTitle = await seed(
      alphaChannelId,
      'Programação básica',
      '2026-11-01T10:00:00Z',
    );
    const newerTitle = await seed(
      progChannelId,
      'Programação avançada',
      '2026-11-02T10:00:00Z',
    );
    const channelOnly = await seed(
      progChannelId,
      'Vlog',
      '2026-11-05T10:00:00Z',
    );

    const page = await service.search('programacao', undefined, undefined, 24);

    expect(ids(page)).toEqual([
      newerTitle.public_id,
      olderTitle.public_id,
      channelOnly.public_id,
    ]);
  });

  it('should walk every result exactly once across the tier boundary', async () => {
    const seeded = [
      await seed(alphaChannelId, 'Programação 1', '2026-11-01T10:00:00Z'),
      await seed(alphaChannelId, 'Programação 2', '2026-11-02T10:00:00Z'),
      await seed(progChannelId, 'Programação 3', '2026-11-02T10:00:00Z'),
      await seed(progChannelId, 'Vlog A', '2026-11-03T10:00:00Z'),
      await seed(progChannelId, 'Vlog B', '2026-11-04T10:00:00Z'),
    ];

    const seen: string[] = [];
    let cursor: string | undefined;
    do {
      const page = await service.search('programacao', undefined, cursor, 2);
      seen.push(...ids(page));
      cursor = page.next_cursor ?? undefined;
    } while (cursor !== undefined && seen.length < 20);

    expect(seen).toHaveLength(seeded.length);
    expect(new Set(seen)).toEqual(new Set(seeded.map((v) => v.public_id)));
    expect(seen.slice(3).sort()).toEqual(
      [seeded[3].public_id, seeded[4].public_id].sort(),
    );
  });

  it('should treat % and _ in the term literally', async () => {
    const literal = await seed(
      alphaChannelId,
      'Desconto 100%',
      '2026-11-01T10:00:00Z',
    );
    await seed(alphaChannelId, 'Nota 1000', '2026-11-02T10:00:00Z');
    await seed(alphaChannelId, 'a1b', '2026-11-03T10:00:00Z');

    expect(ids(await service.search('100%', undefined, undefined, 24))).toEqual(
      [literal.public_id],
    );
    expect(ids(await service.search('a_b', undefined, undefined, 24))).toEqual(
      [],
    );
  });

  it('should narrow by category and reject an unknown slug', async () => {
    const categories = dataSource.getRepository(Category);
    const musica = await categories.findOneByOrFail({ slug: 'musica' });
    const jogos = await categories.findOneByOrFail({ slug: 'jogos' });
    const music = await seed(
      alphaChannelId,
      'Programação musical',
      '2026-11-01T10:00:00Z',
      {
        category_id: musica.id,
      },
    );
    await seed(alphaChannelId, 'Programação de jogos', '2026-11-02T10:00:00Z', {
      category_id: jogos.id,
    });

    expect(
      ids(await service.search('programacao', 'musica', undefined, 24)),
    ).toEqual([music.public_id]);
    await expect(
      service.search('programacao', 'nao-existe', undefined, 24),
    ).rejects.toMatchObject({ errorCode: 'CATEGORY_NOT_FOUND' });
  });

  it('should exclude drafts, unlisted and not-ready videos', async () => {
    const eligible = await seed(
      alphaChannelId,
      'Programação',
      '2026-11-01T10:00:00Z',
    );
    await seed(alphaChannelId, 'Programação draft', '2026-11-02T10:00:00Z', {
      publication_status: 'draft',
    });
    await seed(alphaChannelId, 'Programação unlisted', '2026-11-03T10:00:00Z', {
      visibility: 'unlisted',
    });
    await seed(
      alphaChannelId,
      'Programação processing',
      '2026-11-04T10:00:00Z',
      {
        processing_status: 'processing',
      },
    );

    expect(
      ids(await service.search('programacao', undefined, undefined, 24)),
    ).toEqual([eligible.public_id]);
  });
});
