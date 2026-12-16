import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { handleError } from './errors.ts'

export async function query<T>(
  postgres: Pick<PostgresApi, 'queryRaw'>,
  sql: string,
  params: unknown[] = [],
): Promise<T[] | Response> {
  try {
    return await postgres.queryRaw<T>(sql, params)
  } catch (error) {
    return handleError(error)
  }
}
