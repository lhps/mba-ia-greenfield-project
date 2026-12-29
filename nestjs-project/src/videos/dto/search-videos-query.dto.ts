import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';
import { CatalogVideosQueryDto } from './catalog-videos-query.dto';

/** Search query (phase-07 TD-07): required trimmed `q` (2–100 chars) plus the catalog filters. */
export class SearchVideosQueryDto extends CatalogVideosQueryDto {
  /** Search term, matched against video title, channel name and channel nickname. */
  @ApiProperty({ minLength: 2, maxLength: 100, example: 'programacao' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString()
  @Length(2, 100)
  q: string;
}
