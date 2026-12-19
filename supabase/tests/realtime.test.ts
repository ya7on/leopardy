import assert from 'node:assert/strict'
import { getDatabase } from '../functions/_shared/db.ts'
import * as realtime from '../functions/_shared/repo/realtime.ts'
import './local-supabase.ts'

Deno.test('sendGame rolls back the broadcast with its transaction', async () => {
  const db = getDatabase()
  const gameId = crypto.randomUUID()
  const topic = `game:${gameId}`
  const query = 'SELECT event FROM realtime.messages WHERE topic = $1'
  const rollback = new Error('Roll back the game event')
  await assert.rejects(db.transaction(async tx => {
    await realtime.sendGame(tx, {
      gameId,
      event: 'player.moved',
      payload: {
        eventId: crypto.randomUUID(),
        player: { id: crypto.randomUUID(), position: 2, coins: 0 },
        value: 2,
      },
    })
    assert.deepEqual((await tx.query(query, [topic])).rows, [{ event: 'player.moved' }])
    throw rollback
  }), error => error === rollback)
  assert.deepEqual((await db.query(query, [topic])).rows, [])
})
