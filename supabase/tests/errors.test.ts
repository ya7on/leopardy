import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { closePool, getDatabase } from '../functions/_shared/db.ts'
import { InternalServerError } from '../functions/_shared/error.ts'
import { withDatabase } from '../functions/_shared/middlewares/with-database.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as players from '../functions/_shared/repo/players.ts'
import './local-supabase.ts'

Deno.test('withDatabase reuses the database until the pool closes and retries failed initialization', async () => {
  const url = Deno.env.get('SUPABASE_DB_URL')!
  const handler = pipeline([withErrors(), withDatabase()], async () => new Response(null, { status: 204 }))
  const req = new Request('http://localhost/')
  try {
    const db = getDatabase()
    Deno.env.delete('SUPABASE_DB_URL')
    assert.equal((await handler(req)).status, 204)
    assert.equal(getDatabase(), db)

    await closePool()
    const response = await handler(req)
    assert.equal(response.status, 503)
    assert.deepEqual(await response.json(), { code: 'SERVICE_UNAVAILABLE', message: 'Service temporarily unavailable' })
  } finally {
    Deno.env.set('SUPABASE_DB_URL', url)
  }
  assert.equal((await handler(req)).status, 204)
})

Deno.test('withDatabase only needs a connection when a query runs', async () => {
  const url = Deno.env.get('SUPABASE_DB_URL')!
  Deno.env.set('SUPABASE_DB_URL', 'postgresql://127.0.0.1:1/postgres')
  try {
    const handler = pipeline([withErrors(), withDatabase()], async (req, { db }) => {
      if (req.method === 'POST') await db.query('SELECT 1')
      return new Response(null, { status: 204 })
    })
    assert.equal((await handler(new Request('http://localhost/'))).status, 204)
    const response = await handler(new Request('http://localhost/', { method: 'POST' }))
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

Deno.test('players.move rejects another user’s player', async () => {
  const owner = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  await assert.rejects(getDatabase().transaction(async db => {
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [owner])
    await db.query('INSERT INTO public.games (id, starts_at) VALUES ($1, NOW())', [gameId])
    await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, owner])
    await players.move(db, { playerId, userId: crypto.randomUUID(), steps: 1 })
    assert.fail('Moved another user’s player')
  }), InternalServerError)
})
