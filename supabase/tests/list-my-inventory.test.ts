import assert from 'node:assert/strict'
import { createBoard, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-my-inventory'

Deno.test('list-my-inventory returns only the caller’s copies in the requested game, oldest first', async () => {
  const gameId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const list = () => request(path, { gameId }, token)
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, undefined, token)).status, 400)
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    const missing = await list()
    assert.equal(missing.status, 404)

    const boardId = crypto.randomUUID()
    const otherGameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const otherPlayerId = crypto.randomUUID()
    const secondGamePlayerId = crypto.randomUUID()
    const spoofed = () => request(path, {
      gameId, userId: otherId, playerId: otherPlayerId, playerIds: [otherPlayerId, secondGamePlayerId],
    }, token)
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, finished_at, state) VALUES
          ($1, $3, $4, 'BAG222', '2020-01-01T00:00:00Z', '2020-01-03T00:00:00Z', '{"type":"lobby"}'),
          ($2, $3, $5, 'BAG223', NOW(), NULL, '{"type":"lobby"}')
      `, [gameId, otherGameId, boardId, otherId, id])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3), ($4, $5, $6)
      `, [otherPlayerId, gameId, otherId, secondGamePlayerId, otherGameId, id])
      const { rows: [cursedDice, magnet] } = await db.query('SELECT id FROM public.items ORDER BY kind')
      await db.query(`
        INSERT INTO public.inventory (player_id, item_id) VALUES ($1, $3), ($2, $3)
      `, [otherPlayerId, secondGamePlayerId, cursedDice.id])
      const hidden = await spoofed()
      assert.equal(hidden.status, 404)
      assert.deepEqual(hidden.body, missing.body)

      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      const empty = await list()
      assert.equal(empty.status, 200)
      assert.deepEqual(empty.body, { inventory: [] })

      const [last, first, second] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()].sort()
      const earlier = '2020-01-01T12:00:00.123Z'
      const later = '2020-01-02T12:00:00.456Z'
      await db.query(`
        INSERT INTO public.inventory (id, player_id, item_id, created_at) VALUES
          ($1, $4, $5, $7), ($2, $4, $6, $8), ($3, $4, $6, $8)
      `, [last, second, first, playerId, magnet.id, cursedDice.id, later, earlier])
      const response = await spoofed()
      assert.equal(response.status, 200)
      assert.deepEqual(response.body, {
        inventory: [
          { id: first, playerId, itemId: cursedDice.id, createdAt: earlier },
          { id: second, playerId, itemId: cursedDice.id, createdAt: earlier },
          { id: last, playerId, itemId: magnet.id, createdAt: later },
        ],
      })
    } finally {
      await db.query('DELETE FROM public.inventory WHERE player_id IN ($1, $2, $3)', [
        playerId, otherPlayerId, secondGamePlayerId,
      ])
      await db.query('DELETE FROM public.players WHERE game_id IN ($1, $2)', [gameId, otherGameId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
