import assert from 'node:assert/strict'
import { createBoard, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-effects'

Deno.test('list-effects returns all stored effects only for the requested game the caller joined', async () => {
  const gameId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const list = () => request(path, { gameId }, token)
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, {}, token)).status, 400)
    const missing = await list()
    assert.equal(missing.status, 404)

    const boardId = crypto.randomUUID()
    const otherGameId = crypto.randomUUID()
    const [playerId, otherPlayerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    const separateId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state) VALUES
          ($1, $3, $4, 'EFF227', '{"type":"lobby"}'), ($2, $3, $5, 'EFF228', '{"type":"lobby"}')
      `, [gameId, otherGameId, boardId, otherId, id])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3), ($4, $5, $6)
      `, [otherPlayerId, gameId, otherId, separateId, otherGameId, id])
      const hidden = await request(path, { gameId, userId: otherId }, token)
      assert.equal(hidden.status, 404)
      assert.deepEqual(hidden.body, missing.body)

      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      const empty = await list()
      assert.equal(empty.status, 200)
      assert.deepEqual(empty.body, { effects: [] })

      await db.query('UPDATE public.games SET started_at = NOW(), state = $2 WHERE id = $1', [
        gameId, { type: 'player_turn', round: 2, playerId },
      ])
      await db.query(`
        INSERT INTO public.player_effects (player_id, kind, remaining_turns) VALUES
          ($1, 'cursed_dice', 3), ($2, 'cursed_dice', 2), ($3, 'cursed_dice', 4)
      `, [otherPlayerId, playerId, separateId])
      const expected = {
        effects: [
          { playerId, kind: 'cursed_dice', remainingTurns: 2 },
          { playerId: otherPlayerId, kind: 'cursed_dice', remainingTurns: 3 },
        ],
      }
      const response = await list()
      assert.equal(response.status, 200)
      assert.deepEqual(response.body, expected)

      await db.query('UPDATE public.games SET finished_at = NOW(), state = $2 WHERE id = $1', [
        gameId, { type: 'finished', winnerId: playerId },
      ])
      assert.deepEqual((await list()).body, expected)
    } finally {
      await db.query('DELETE FROM public.player_effects WHERE player_id IN ($1, $2, $3)', [
        playerId, otherPlayerId, separateId,
      ])
      await db.query('DELETE FROM public.players WHERE game_id IN ($1, $2)', [gameId, otherGameId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
