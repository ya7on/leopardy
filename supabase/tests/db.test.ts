import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { closePool, connect, type Database, transaction } from '../functions/_shared/db.ts'
import { InternalServerError, NotFoundError, ServiceUnavailableError } from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'
import * as diceRolls from '../functions/_shared/repo/dice-rolls.ts'
import * as playerMovements from '../functions/_shared/repo/player-movements.ts'
import * as players from '../functions/_shared/repo/players.ts'

const { DB_URL } = await new Response(Deno.stdin.readable).json()
assert.equal(new URL(DB_URL).hostname, '127.0.0.1')
Deno.env.set('SUPABASE_DB_URL', DB_URL)

function dbTest(name: string, run: () => Promise<void>) {
  Deno.test(name, async () => {
    try {
      await run()
    } finally {
      await closePool()
    }
  })
}

dbTest('an unconfigured pool raises ServiceUnavailableError', async () => {
  Deno.env.delete('SUPABASE_DB_URL')
  try {
    await assert.rejects(connect(), ServiceUnavailableError)
  } finally {
    Deno.env.set('SUPABASE_DB_URL', DB_URL)
  }
})

dbTest('transaction returns query rows with bound values intact', async () => {
  const { rows } = await transaction(db => db.query('SELECT $1::TEXT AS name', ["O'Brien"]))
  assert.deepEqual(rows, [{ name: "O'Brien" }])
})

dbTest('a missing player raises NotFoundError on lookup and fails the update on move', async () => {
  await assert.rejects(transaction(db => players.getByUserId(db, {
    userId: crypto.randomUUID(),
    gameId: crypto.randomUUID(),
  })), NotFoundError)
  await assert.rejects(transaction(db => players.move(db, {
    playerId: crypto.randomUUID(),
    userId: crypto.randomUUID(),
    steps: 1,
  })), InternalServerError)
})

dbTest('move rejects a valid player ID belonging to another user', async () => {
  await assert.rejects(transaction(async db => {
    const owner = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    await db.query('INSERT INTO auth.users (id) VALUES ($1)', [owner])
    await db.query('INSERT INTO public.games (id, starts_at) VALUES ($1, NOW())', [gameId])
    await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, owner])
    await players.move(db, { playerId, userId: crypto.randomUUID(), steps: 1 })
    assert.fail('Moved another user’s player')
  }), InternalServerError)
})

dbTest('a thrown application error rolls back a successful insert and preserves the error', async () => {
  const error = new Error('Abort the roll')
  let rollId: string | undefined
  await assert.rejects(transaction(async db => {
    const roll = await diceRolls.create(db, { min: 1, max: 3 })
    rollId = roll.id
    throw error
  }), cause => cause === error)

  assert.ok(rollId)
  const { rows } = await transaction(db => db.query('SELECT id FROM public.dice_rolls WHERE id = $1', [rollId]))
  assert.deepEqual(rows, [])
})

async function captureFailure(run: (db: Database) => Promise<unknown>) {
  const handler = pipeline([withErrors()], async () => Response.json(await transaction(run)))
  const logs: unknown[][] = []
  const original = console.error
  console.error = (...args) => logs.push(args)
  try {
    const response = await handler(new Request('http://localhost/'))
    assert.equal(response.status, 500)
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
    assert.equal(logs.length, 1)
    return logs[0][0]
  } finally {
    console.error = original
  }
}

dbTest('a missing player update is identified only in server logs', async () => {
  const error = await captureFailure(db => players.move(db, {
    playerId: crypto.randomUUID(),
    userId: crypto.randomUUID(),
    steps: 1,
  }))
  assert.ok(error instanceof InternalServerError)
  assert.equal(error.message, 'Player was not updated')
})

dbTest('a foreign key violation logs the Postgres error and returns a generic response', async () => {
  const error = await captureFailure(db => playerMovements.create(db, {
    playerId: crypto.randomUUID(),
    diceRollId: crypto.randomUUID(),
  }))
  assert.ok(error instanceof Error && 'code' in error)
  assert.equal(error.code, '23503')
})
