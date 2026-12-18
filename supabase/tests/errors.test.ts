import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { closePool, transaction } from '../functions/_shared/db.ts'
import { InternalServerError } from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as players from '../functions/_shared/repo/players.ts'
import './local-supabase.ts'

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
  await assert.rejects(transaction(async db => {
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [owner])
    await db.query('INSERT INTO public.games (id, starts_at) VALUES ($1, NOW())', [gameId])
    await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, owner])
    await players.move(db, { playerId, userId: crypto.randomUUID(), steps: 1 })
    assert.fail('Moved another user’s player')
  }).finally(closePool), InternalServerError)
})
