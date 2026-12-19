import assert from 'node:assert/strict'
import { getDatabase } from '../functions/_shared/db.ts'
import type { BroadcastEvent } from '../functions/_shared/events.ts'
import * as realtime from '../functions/_shared/repo/realtime.ts'
import './local-supabase.ts'

Deno.test('sendGame and sendUser send the same event to separate private topics and roll back together', async () => {
  const db = getDatabase()
  const gameId = crypto.randomUUID()
  const userId = crypto.randomUUID()
  const topics = [`game:${gameId}`, `user:${userId}`]
  const message: BroadcastEvent = {
    event: 'player.moved',
    payload: {
      eventId: crypto.randomUUID(),
      player: { id: crypto.randomUUID(), position: 2, coins: 0 },
      value: 2,
    },
  }
  const query = `
    SELECT topic, private, event, payload - 'id' AS payload
    FROM realtime.messages WHERE topic IN ($1, $2) ORDER BY topic
  `
  const rollback = new Error('Roll back the game event')
  await assert.rejects(db.transaction(async tx => {
    await realtime.sendGame(tx, { gameId, ...message })
    await realtime.sendUser(tx, { userId, ...message })
    assert.deepEqual((await tx.query(query, topics)).rows, topics.map(topic => ({ topic, private: true, ...message })))
    throw rollback
  }), error => error === rollback)
  assert.deepEqual((await db.query(query, topics)).rows, [])
})
