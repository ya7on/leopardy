import pg from 'npm:pg@8.23.1'
import { PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'

export type Database = Pick<PostgresApi, 'queryRaw'>

export function query<T>(db: Database, sql: string, params: unknown[] = []): Promise<T[]> {
  return db.queryRaw<T>(sql, params)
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
  run: (db: Database) => Promise<T>,
  acquire = () => (pool ??= createPool()).connect(),
): Promise<T> {
  let client: TransactionClient
  try {
    client = await acquire()
  } catch (cause) {
    throw new PostgresPoolError('Connection unavailable', 'POSTGRES_CONNECT_FAILED', { cause })
  }

  let discard = false
  try {
    await client.query('BEGIN')
    const result = await run({
      async queryRaw<Row>(sql: string, params?: unknown[]) {
        return (await client.query(sql, params)).rows as Row[]
      },
    })
    await client.query('COMMIT')
    return result
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch {
      discard = true
    }
    throw error
  } finally {
    client.release(discard)
  }
}
