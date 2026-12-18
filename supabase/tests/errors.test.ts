import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { closePool, connect, transaction } from '../functions/_shared/db.ts'
import {
  BadRequestError,
  ForbiddenError,
  InternalServerError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as diceRolls from '../functions/_shared/repo/dice-rolls.ts'
import * as playerMovements from '../functions/_shared/repo/player-movements.ts'
import * as players from '../functions/_shared/repo/players.ts'

for (const [ErrorType, status, code, message] of [
  [BadRequestError, 400, 'BAD_REQUEST', 'Bad request'],
  [UnauthorizedError, 401, 'UNAUTHORIZED', 'Authentication required'],
  [ForbiddenError, 403, 'FORBIDDEN', 'Forbidden'],
  [NotFoundError, 404, 'NOT_FOUND', 'Not found'],
  [InternalServerError, 500, 'INTERNAL_ERROR', 'Internal server error'],
  [ServiceUnavailableError, 503, 'SERVICE_UNAVAILABLE', 'Service temporarily unavailable'],
] as const) {
  Deno.test(`${code} has a fixed response regardless of the internal message`, async () => {
    for (const detail of [undefined, 'Internal diagnostic']) {
      const handler = pipeline([withErrors()], async () => {
        throw new ErrorType(detail)
      })
      const response = await handler(new Request('http://localhost/'))
      assert.equal(response.status, status)
      assert.equal(response.headers.get('Cache-Control'), 'no-store')
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
      assert.deepEqual(await response.json(), { code, message })
    }
  })
}

const { DB_URL } = await new Response(Deno.stdin.readable).json()
assert.equal(new URL(DB_URL).hostname, '127.0.0.1')
Deno.env.set('SUPABASE_DB_URL', DB_URL)

Deno.test('an unconfigured pool raises ServiceUnavailableError', async () => {
  Deno.env.delete('SUPABASE_DB_URL')
  try {
    await assert.rejects(connect(), ServiceUnavailableError)
  } finally {
    Deno.env.set('SUPABASE_DB_URL', DB_URL)
  }
})

async function captureFailure(run: () => Promise<unknown>) {
  const handler = pipeline([withErrors()], async () => {
    await run()
    return new Response()
  })
  const logs: unknown[] = []
  const original = console.error
  console.error = error => logs.push(error)
  try {
    const response = await handler(new Request('http://localhost/'))
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
    assert.equal(logs.length, 1)
    return logs[0]
  } finally {
    console.error = original
    await closePool()
  }
}

Deno.test('moving another user’s player rolls back prior writes and logs the failure', async () => {
  const owner = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  const error = await captureFailure(() => transaction(async db => {
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [owner])
    await db.query('INSERT INTO public.games (id, starts_at) VALUES ($1, NOW())', [gameId])
    await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, owner])
    await players.move(db, { playerId, userId: crypto.randomUUID(), steps: 1 })
    assert.fail('Moved another user’s player')
  }))
  assert.ok(error instanceof InternalServerError)
  assert.equal(error.message, 'Player was not updated')
  const result = await transaction(db => db.query('SELECT id FROM public.games WHERE id = $1', [gameId]))
    .finally(closePool)
  assert.deepEqual(result.rows, [])
})

Deno.test('a movement for a nonexistent player logs the foreign key violation', async () => {
  const error = await captureFailure(() => transaction(async db => {
    const roll = await diceRolls.create(db, { min: 1, max: 3 })
    await playerMovements.create(db, { playerId: crypto.randomUUID(), diceRollId: roll.id })
  }))
  assert.ok(error instanceof Error && 'code' in error)
  assert.equal(error.code, '23503')
})

Deno.test('unknown errors cannot control the public response', async () => {
  const fake = Object.assign(new Error('Private details'), {
    status: 400, code: 'BAD_REQUEST', publicMessage: 'Private details',
  })
  for (const reason of [fake, 'failure']) {
    assert.equal(await captureFailure(async () => { throw reason }), reason)
  }
})
