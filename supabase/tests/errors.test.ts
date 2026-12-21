import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { getDatabase } from '../functions/_shared/db.ts'
import { InternalServerError, NotFoundError, ServiceUnavailableError } from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as players from '../functions/_shared/repo/players.ts'
import './local-supabase.ts'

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
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [owner])
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Test board')", [boardId])
    await db.query('INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW())', [gameId, boardId])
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
