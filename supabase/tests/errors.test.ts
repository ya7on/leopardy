import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { DatabaseError } from 'npm:pg@8.23.1'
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

Deno.test('unrelated errors cannot set the public response through matching fields', async () => {
  const handler = pipeline([withErrors()], async () => {
    throw Object.assign(new Error('Internal diagnostic'), {
      status: 400, code: 'BAD_REQUEST', publicMessage: 'Private details',
    })
  })
  const response = await handler(new Request('http://localhost/'))
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

async function captureFailure(run: () => Promise<unknown>) {
  const handler = pipeline([withErrors()], async () => Response.json(await run()))
  const logs: unknown[][] = []
  const original = console.error
  console.error = (...args) => logs.push(args)
  try {
    const response = await handler(new Request('http://localhost/'))
    assert.equal(response.status, 500)
    assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
    assert.equal(logs.length, 1)
    return JSON.stringify(logs[0])
  } finally {
    console.error = original
  }
}

Deno.test('a missing player update is identified only in server logs', async () => {
  const db = { queryRaw: async () => [] }
  const move = await captureFailure(() => players.move(db, { playerId: 'player', steps: 1 }))
  assert.match(move, /Player was not updated/)
})

Deno.test('insert failures without error codes identify the repository in server logs', async () => {
  const db = { queryRaw: async () => { throw new Error('private details') } }
  const roll = await captureFailure(() => diceRolls.create(db, { min: 1, max: 3 }))
  const movement = await captureFailure(() =>
    playerMovements.create(db, { playerId: 'player', diceRollId: 'roll' }))
  assert.match(roll, /dice-rolls\.ts:\d+:\d+/)
  assert.match(movement, /player-movements\.ts:\d+:\d+/)
  assert.doesNotMatch(roll + movement, /private details/)
})

Deno.test('Postgres logs retain SQLSTATE without database messages or details', async () => {
  const error = new DatabaseError('private message', 0, 'error')
  error.code = '23505'
  error.detail = 'private detail'
  const log = await captureFailure(() => Promise.reject(error))
  assert.match(log, /23505/)
  assert.doesNotMatch(log, /private/)
})
