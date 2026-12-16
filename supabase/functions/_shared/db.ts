import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { Err, Ok, type Result } from './result.ts'

export async function query<T>(
  postgres: Pick<PostgresApi, 'queryRaw'>,
  sql: string,
  params: unknown[] = [],
): Promise<Result<T[]>> {
  try {
    return Ok(await postgres.queryRaw<T>(sql, params))
  } catch (error) {
    return Err(error instanceof Error ? error : new Error('Unknown database error', { cause: error }))
  }
}
