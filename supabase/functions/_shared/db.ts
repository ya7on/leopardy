import { PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'

export type Query = PostgresApi['queryRaw']

export async function withDatabase(
  postgres: PostgresApi,
  errorMessage: string,
  run: (query: Query) => Promise<Response>,
): Promise<Response> {
  try {
    return await run(postgres.queryRaw.bind(postgres))
  } catch (error) {
    const code = error instanceof Error && 'code' in error && typeof error.code === 'string'
      ? error.code
      : 'UNKNOWN'
    const status = error instanceof PostgresPoolError ? 503 : 500
    console.error(errorMessage, { code, status })
    return Response.json({ error: errorMessage }, { status })
  }
}
