import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { PublicChannelVideosQueryDto } from './public-channel-videos-query.dto';

/** Home catalog query: inherited keyset pagination plus an optional category filter (phase-07 TD-02). */
export class CatalogVideosQueryDto extends PublicChannelVideosQueryDto {
  /** Category slug (e.g. `musica`); an unknown slug returns 404 `CATEGORY_NOT_FOUND`. */
  @ApiPropertyOptional({ example: 'musica' })
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  category?: string;
}
