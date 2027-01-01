import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { getDatabase } from '../functions/_shared/db.ts'
import { InternalServerError, NotFoundError, ServiceUnavailableError } from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, request, withUsers } from './local-supabase.ts'

Deno.test('request IDs with an invalid UUID variant give BAD_REQUEST', async () => {
  await withUsers(async (_, { id, token }) => {
    const invalid = '00000000-0000-4000-1000-000000000001'
    for (const [endpoint, body] of [
      ['get-board', { boardId: invalid }],
      ['create-game', { boardId: invalid, name: 'Test game' }],
      ['start-game', { gameId: invalid }],
      ['get-game', { gameId: invalid }],
      ['list-effects', { gameId: invalid }],
      ['list-my-inventory', { gameId: invalid }],
      ['list-players', { gameId: invalid }],
      ['list-users-by-ids', { userIds: [id, invalid] }],
      ['roll-dice', { gameId: invalid }],
      ['buy-item', { gameId: invalid, itemId: crypto.randomUUID() }],
      ['buy-item', { gameId: crypto.randomUUID(), itemId: invalid }],
    ] as const) {
      const response = await request(`/functions/v1/${endpoint}`, body, token)
      assert.equal(response.status, 400, endpoint)
      assert.deepEqual(response.body, { code: 'BAD_REQUEST', message: 'Bad request' }, endpoint)
    }
  })
})

Deno.test('getDatabase reuses the database until the pool closes and retries failed initialization', async () => {
  const url = Deno.env.get('SUPABASE_DB_URL')!
  const db = getDatabase()
  try {
    Deno.env.delete('SUPABASE_DB_URL')
    assert.equal(getDatabase(), db)

    await db.close()
    await assert.rejects(db.query('SELECT 1'), ServiceUnavailableError)
    assert.throws(getDatabase, ServiceUnavailableError)
  } finally {
    Deno.env.set('SUPABASE_DB_URL', url)
  }
  const next = getDatabase()
  assert.notEqual(next, db)
  assert.equal((await next.query('SELECT 1 AS value')).rows[0].value, 1)
})

Deno.test('getDatabase only needs a connection when a query runs', async () => {
  const url = Deno.env.get('SUPABASE_DB_URL')!
  Deno.env.set('SUPABASE_DB_URL', 'postgresql://127.0.0.1:1/postgres')
  try {
    const db = getDatabase()
    const handler = pipeline([withErrors()], async () => {
      await db.query('SELECT 1')
      return new Response(null, { status: 204 })
    })
    const response = await handler(new Request('http://localhost/'))
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { code: 'SERVICE_UNAVAILABLE', message: 'Service temporarily unavailable' })
  } finally {
    Deno.env.set('SUPABASE_DB_URL', url)
  }
})

Deno.test('unknown errors return a generic 500 response', async () => {
  const handler = pipeline([withErrors()], async () => {
    throw new Error('Private details')
  })
  const response = await handler(new Request('http://localhost/'))
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('players.getByUserIdForUpdate cannot select another user’s player', async () => {
  const owner = crypto.randomUUID()
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  await assert.rejects(getDatabase().transaction(async db => {
    await db.query('INSERT INTO auth.users (id, raw_user_meta_data) VALUES ($1, $2)', [owner, { display_name: 'Leo' }])
    await createBoard(db, boardId)
    await db.query(`
      INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
      VALUES ($1, $2, $3, 'ERR222', NOW(), '{"type":"lobby"}')
    `, [gameId, boardId, owner])
    await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, owner])
    await players.getByUserIdForUpdate(db, { userId: crypto.randomUUID(), gameId })
    assert.fail('Selected another user’s player')
  }), NotFoundError)
})

Deno.test('players.update fails when the player is missing', async () => {
  await assert.rejects(players.update(getDatabase(), {
    id: crypto.randomUUID(), position: 1, coins: 5,
  }), InternalServerError)
})
