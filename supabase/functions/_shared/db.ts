import pg from 'npm:pg@8.23.1'
import { PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { Err, Ok, type Result } from './result.ts'

export type Database = Pick<PostgresApi, 'queryRaw'>

function databaseError(error: unknown) {
  return error instanceof Error ? error : new Error('Unknown database error', { cause: error })
}

export async function query<T>(
  postgres: Database,
  sql: string,
  params: unknown[] = [],
): Promise<Result<T[]>> {
  try {
    return Ok(await postgres.queryRaw<T>(sql, params))
  } catch (error) {
    return Err(databaseError(error))
  }
}

type TransactionClient = {
  query(sql: string, params?: unknown[]): Promise<{ rows: unknown[] }>
  release(discard?: boolean): void
}

type Pool = { connect(): Promise<TransactionClient> }
let pool: Pool | undefined

function createPool(): Pool {
  const connectionString = Deno.env.get('SUPABASE_DB_URL')
  if (!connectionString) throw new Error('Missing SUPABASE_DB_URL')
  const connections = new pg.Pool({ connectionString, max: 4, connectionTimeoutMillis: 10_000 })
  connections.on('error', () => console.error('Idle database connection lost'))
  return connections
}

// Runs as the server role. Callers must scope queries to the verified user.
export async function transaction<T>(
  run: (db: Database) => Promise<Result<T>>,
  acquire = () => (pool ??= createPool()).connect(),
): Promise<Result<T>> {
  let client: TransactionClient
  try {
    client = await acquire()
  } catch (cause) {
    return Err(new PostgresPoolError('Connection unavailable', 'POSTGRES_CONNECT_FAILED', { cause }))
  }

  let discard = false
  try {
    await client.query('BEGIN')
    const result = await run({
      async queryRaw<Row>(sql: string, params?: unknown[]) {
        return (await client.query(sql, params)).rows as Row[]
      },
    })
    if (!result.ok) throw result.error
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      discard = true
    }
    return Err(databaseError(error))
  } finally {
    client.release(discard)
  }
}
