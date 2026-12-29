import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Home catalog keyset indexes (phase-07 TD-01, TD-02) and the trigram search
 * engine (phase-07 TD-03): `pg_trgm` + `unaccent`, an IMMUTABLE `unaccent`
 * wrapper (required in index expressions) and GIN expression indexes over the
 * video title and the channel name/nickname.
 */
export class AddCatalogSearchIndexes1798500000000 implements MigrationInterface {
  name = 'AddCatalogSearchIndexes1798500000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
    await queryRunner.query(
      `CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
       LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
       AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_videos_published_at_public_id" ON "videos" ("published_at", "public_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_videos_category_published_at_public_id" ON "videos" ("category_id", "published_at", "public_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_videos_title_trgm" ON "videos" USING GIN (immutable_unaccent(lower("title")) gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_channels_name_trgm" ON "channels" USING GIN (immutable_unaccent(lower("name")) gin_trgm_ops)`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_channels_nickname_trgm" ON "channels" USING GIN (immutable_unaccent(lower("nickname")) gin_trgm_ops)`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_channels_nickname_trgm"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_channels_name_trgm"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_videos_title_trgm"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_videos_category_published_at_public_id"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_videos_published_at_public_id"`,
    );
    // Extensions stay installed: other objects may depend on them.
    await queryRunner.query(`DROP FUNCTION IF EXISTS immutable_unaccent(text)`);
  }
}
