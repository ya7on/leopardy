import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { Errors } from 'npm:@supabase/server@1.10.0'
import { query, transaction } from '../functions/_shared/db.ts'
import { NotFoundError } from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as diceRolls from '../functions/_shared/repo/dice-rolls.ts'
import * as playerMovements from '../functions/_shared/repo/player-movements.ts'
import * as players from '../functions/_shared/repo/players.ts'

function runHandler(run: () => Promise<unknown>) {
  const handler = pipeline([withErrors()], async () => Response.json(await run()))
  return handler(new Request('http://localhost/'))
}

Deno.test('passes SQL and values separately and returns the rows', async () => {
  const postgres = {
    async queryRaw(sql: string, params?: unknown[]) {
      assert.equal(sql, 'SELECT $1::TEXT')
      assert.deepEqual(params, ["O'Brien"])
      return []
    },
  }
  assert.deepEqual(await query(postgres, 'SELECT $1::TEXT', ["O'Brien"]), [])
})

Deno.test('only a lookup may return no rows', async () => {
  const db = { queryRaw: async () => [] }
  assert.equal(await players.getByUserId(db, { userId: 'user', gameId: 'game' }), null)
  await assert.rejects(diceRolls.create(db, { min: 1, max: 3 }), /Roll was not created/)
  await assert.rejects(
    playerMovements.create(db, { playerId: 'player', diceRollId: 'roll' }),
    /Movement was not created/,
  )
  await assert.rejects(players.move(db, { playerId: 'player', steps: 1 }), /Player was not updated/)
})

Deno.test('middleware hides SQL error details in the HTTP response', async () => {
  const db = { queryRaw: () => Promise.reject(new Error('private details')) }
  const response = await runHandler(() => query(db, 'SELECT 1'))
  assert.equal(response.status, 500)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('middleware handles non-Error rejections', async () => {
  const response = await runHandler(() => Promise.reject('failure'))
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('an unavailable pool returns HTTP 503 for queries and transactions', async () => {
  const busy = async () => {
    throw Errors.POSTGRES_POOL_BUSY({ max: 1, waitedMs: 20 })
  }
  const responses = [
    await runHandler(() => query({ queryRaw: busy }, 'SELECT 1')),
    await runHandler(() => transaction(async () => assert.fail('unexpected transaction'), busy)),
  ]
  for (const response of responses) {
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), {
      code: 'SERVICE_UNAVAILABLE',
      message: 'Service temporarily unavailable',
    })
  }
})

function recordingClient(events: string[]) {
  return {
    async query(sql: string) {
      events.push(sql)
      return { rows: [] }
    },
    release(discard = false) {
      events.push(discard ? 'discard' : 'release')
    },
  }
}

Deno.test('transaction commits and returns the callback value directly', async () => {
  const events: string[] = []
  const result = await transaction(async db => {
    await query(db, 'SELECT 1')
    return { value: 3, position: 10 }
  }, async () => recordingClient(events))

  assert.deepEqual(result, { value: 3, position: 10 })
  assert.deepEqual(events, ['BEGIN', 'SELECT 1', 'COMMIT', 'release'])
})

Deno.test('a missing row rolls back the transaction and returns HTTP 404', async () => {
  const events: string[] = []
  const response = await runHandler(() => transaction(async db => {
    await query(db, 'SELECT 1 WHERE FALSE')
    throw new NotFoundError('Player not found')
  }, async () => recordingClient(events)))

  assert.deepEqual(events, ['BEGIN', 'SELECT 1 WHERE FALSE', 'ROLLBACK', 'release'])
  assert.equal(response.status, 404)
  assert.deepEqual(await response.json(), { code: 'NOT_FOUND', message: 'Not found' })
})

Deno.test('transaction preserves a thrown error and discards a connection if rollback fails', async () => {
  const error = new Error('Interrupted operation')
  let discarded = false
  const result = transaction(async () => {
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

  await assert.rejects(result, cause => cause === error)
  assert.ok(discarded)
})
