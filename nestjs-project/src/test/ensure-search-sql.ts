import type { DataSource } from 'typeorm';

/**
 * Recreates the search SQL objects of migration AddCatalogSearchIndexes
 * (`pg_trgm`, `unaccent`, `immutable_unaccent`) for suites whose schema comes
 * from `synchronize: true`, which never creates extensions or functions.
 * Idempotent; keep the function body identical to the migration.
 */
export async function ensureSearchSqlObjects(
  dataSource: DataSource,
): Promise<void> {
  await dataSource.query(`CREATE EXTENSION IF NOT EXISTS pg_trgm`);
  await dataSource.query(`CREATE EXTENSION IF NOT EXISTS unaccent`);
  await dataSource.query(
    `CREATE OR REPLACE FUNCTION immutable_unaccent(text) RETURNS text
     LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
     AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$`,
  );
}
