// @ts-types="npm:@types/pg@8.23.1"
import pg from 'npm:pg@8.23.1'
import { ServiceUnavailableError } from './error.ts'

export type Database = Pick<pg.PoolClient, 'query'>

let pool: pg.Pool | undefined

function createPool(): pg.Pool {
  const connectionString = Deno.env.get('SUPABASE_DB_URL')
  if (!connectionString) throw new Error('Missing SUPABASE_DB_URL')
  const connections = new pg.Pool({ connectionString, max: 4, connectionTimeoutMillis: 10_000 })
  connections.on('error', () => console.error('Idle database connection lost'))
  return connections
}

export async function closePool() {
  const current = pool
  pool = undefined
  await current?.end()
}

// Runs as the server role. Callers must scope queries to the verified user.
export async function connect(): Promise<pg.PoolClient> {
  try {
    return await (pool ??= createPool()).connect()
  } catch (cause) {
    throw new ServiceUnavailableError('Database connection unavailable', { cause })
  }
}

export async function transaction<T>(run: (db: Database) => Promise<T>): Promise<T> {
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
