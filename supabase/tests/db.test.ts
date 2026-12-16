import assert from 'node:assert/strict'
import { Errors } from 'npm:@supabase/server@1.10.0'
import { query } from '../functions/_shared/db.ts'

Deno.test('passes SQL and values separately and returns the rows', async () => {
  const postgres = {
    async queryRaw(sql: string, params?: unknown[]) {
      assert.equal(sql, 'SELECT $1::TEXT')
      assert.deepEqual(params, ["O'Brien"])
      return []
    },
  }
  const rows = await query(postgres, 'SELECT $1::TEXT', ["O'Brien"])
  assert.deepEqual(rows, [])
})

Deno.test('hides SQL error details from the caller', async () => {
  const postgres = { queryRaw: () => Promise.reject(new Error('private details')) }
  const response = await query(postgres, 'SELECT 1')
  assert.ok(response instanceof Response)
  assert.equal(response.status, 500)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('reports an unavailable Postgres pool as a temporary failure', async () => {
  const postgres = {
    queryRaw() {
      throw Errors.POSTGRES_POOL_BUSY({ max: 1, waitedMs: 20 })
    },
  }
  const response = await query(postgres, 'SELECT 1')
  assert.ok(response instanceof Response)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    code: 'SERVICE_UNAVAILABLE',
    message: 'Service temporarily unavailable',
  })
})
