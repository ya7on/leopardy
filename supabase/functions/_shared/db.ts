// @ts-types="npm:@types/pg@8.23.1"
import pg from 'npm:pg@8.23.1'
import { ServiceUnavailableError } from './error.ts'

export interface Database {
  query<Row extends pg.QueryResultRow = pg.QueryResultRow>(
    sql: string,
    params?: unknown[],
  ): Promise<pg.QueryResult<Row>>
}

let database: ReturnType<typeof createDatabase> | undefined

// Runs as the server role. Callers must scope queries to the verified user.
export function getDatabase() {
  return (database ??= createDatabase()).db
}

export async function closePool() {
  const current = database
  database = undefined
  await current?.pool.end()
}

function createDatabase() {
  const connectionString = Deno.env.get('SUPABASE_DB_URL')
  if (!connectionString) throw new ServiceUnavailableError('Missing SUPABASE_DB_URL')
  const pool = new pg.Pool({ connectionString, max: 4, connectionTimeoutMillis: 10_000 })
  pool.on('error', () => console.error('Idle database connection lost'))

  async function connect() {
    try {
      return await pool.connect()
    } catch (cause) {
      throw new ServiceUnavailableError('Database connection unavailable', { cause })
    }
  }

  async function query<Row extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params?: unknown[]) {
    const client = await connect()
    try {
      return await client.query<Row>(sql, params)
    } finally {
      client.release()
    }
  }

  async function transaction<T>(run: (tx: Database) => Promise<T>): Promise<T> {
    const client = await connect()
    let discard = false
    try {
      await client.query('BEGIN')
      const result = await run(client)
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

  return { pool, db: { query, transaction } }
}
