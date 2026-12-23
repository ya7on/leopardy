// @ts-types="npm:@types/pg@8.23.1"
import pg from 'npm:pg@8.23.1'
import { ServiceUnavailableError } from './error.ts'

export interface QueryExecutor {
  query<Row extends pg.QueryResultRow = pg.QueryResultRow>(
    sql: string,
    params?: unknown[],
  ): Promise<pg.QueryResult<Row>>
}

let database: Database | undefined

// RLS does not always prevent server access.
//
// Use the verified user ID to filter user-owned rows.
export function getDatabase(): Database {
  return database ??= new Database()
}

export async function closePool() {
  await database?.close()
}

export class Database implements QueryExecutor {
  readonly #pool: pg.Pool

  constructor() {
    const connectionString = Deno.env.get('SUPABASE_DB_URL')
    if (!connectionString) throw new ServiceUnavailableError('Missing SUPABASE_DB_URL')
    this.#pool = new pg.Pool({ connectionString, max: 4, connectionTimeoutMillis: 10_000 })
    this.#pool.on('error', () => console.error('Idle database connection lost'))
  }

  async #connect() {
    try {
      return await this.#pool.connect()
    } catch (cause) {
      throw new ServiceUnavailableError('Database connection unavailable', { cause })
    }
  }

  async query<Row extends pg.QueryResultRow = pg.QueryResultRow>(sql: string, params?: unknown[]) {
    const client = await this.#connect()
    try {
      return await client.query<Row>(sql, params)
    } finally {
      client.release()
    }
  }

  async transaction<T>(run: (tx: QueryExecutor) => Promise<T>): Promise<T> {
    const client = await this.#connect()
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

  async close() {
    if (database === this) database = undefined
    await this.#pool.end()
  }
}
