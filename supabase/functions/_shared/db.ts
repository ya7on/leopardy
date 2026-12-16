import { PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { errorResponse } from './errors.ts'

export type Query = PostgresApi['queryRaw']

export async function withDatabase(
  postgres: PostgresApi,
  run: (query: Query) => Promise<Response>,
): Promise<Response> {
  try {
    return await run(postgres.queryRaw.bind(postgres))
  } catch (error) {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'UNKNOWN'
    const response = errorResponse(
      error instanceof PostgresPoolError ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_ERROR',
    )
    console.error('Database request failed', { code, status: response.status })
    return response
  }
}
