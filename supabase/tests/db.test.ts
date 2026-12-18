import assert from 'node:assert/strict'
import { Errors } from 'npm:@supabase/server@1.10.0'
import { query, transaction } from '../functions/_shared/db.ts'
import { handleError, NotFoundError } from '../functions/_shared/error.ts'
import { Err } from '../functions/_shared/result.ts'

Deno.test('passes SQL and values separately and returns the rows', async () => {
  const postgres = {
    async queryRaw(sql: string, params?: unknown[]) {
      assert.equal(sql, 'SELECT $1::TEXT')
      assert.deepEqual(params, ["O'Brien"])
      return []
    },
  }
  const result = await query(postgres, 'SELECT $1::TEXT', ["O'Brien"])
  assert.deepEqual(result, { ok: true, value: [] })
})

Deno.test('preserves the SQL error and hides its details in the HTTP response', async () => {
  const error = new Error('private details')
  const result = await query({ queryRaw: () => Promise.reject(error) }, 'SELECT 1')
  assert.ok(!result.ok)
  assert.equal(result.error, error)

  const response = handleError(result.error)
  assert.equal(response.status, 500)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('wraps a non-Error rejection and preserves the cause', async () => {
  const result = await query({ queryRaw: () => Promise.reject('failure') }, 'SELECT 1')
  assert.ok(!result.ok)
  assert.ok(result.error instanceof Error)
  assert.equal(result.error.cause, 'failure')
})

Deno.test('reports an unavailable Postgres pool as a temporary failure', async () => {
  const postgres = {
    queryRaw() {
      throw Errors.POSTGRES_POOL_BUSY({ max: 1, waitedMs: 20 })
    },
  }
  const result = await query(postgres, 'SELECT 1')
  assert.ok(!result.ok)
  const response = handleError(result.error)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    code: 'SERVICE_UNAVAILABLE',
    message: 'Service temporarily unavailable',
  })
})

Deno.test('a missing row rolls back the transaction and returns HTTP 404', async () => {
  const events: string[] = []
  const client = {
    async query(sql: string) {
      events.push(sql)
      return { rows: [] }
    },
    release(discard = false) {
      events.push(discard ? 'discard' : 'release')
    },
  }
  const error = new NotFoundError('Player not found')
  const result = await transaction(async db => {
    const rows = await query(db, 'SELECT 1 WHERE FALSE')
    assert.deepEqual(rows, { ok: true, value: [] })
    return Err(error)
  }, async () => client)

  assert.ok(!result.ok)
  assert.equal(result.error, error)
  assert.deepEqual(events, ['BEGIN', 'SELECT 1 WHERE FALSE', 'ROLLBACK', 'release'])
  const response = handleError(result.error)
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { code: 'NOT_FOUND', message: 'Not found' })
})

Deno.test('transaction preserves a thrown error and discards a connection if rollback fails', async () => {
  const error = new Error('Interrupted operation')
  let discarded = false
  const result = await transaction(async () => {
    throw error
  }, async () => ({
    async query(sql: string) {
      if (sql === 'ROLLBACK') throw new Error('Connection lost')
      return { rows: [] }
    },
    release(discard) {
      discarded = discard === true
    },
  }))

  assert.ok(!result.ok)
  assert.equal(result.error, error)
  assert.ok(discarded)
})
