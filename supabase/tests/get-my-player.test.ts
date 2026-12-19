import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/get-my-player'

Deno.test('get-my-player returns the game ID, caller’s player ID and latest movement time for each game', async () => {
  const gameId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const get = () => request(path, { gameId }, token)
    assert.equal((await get()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, {}, token)).status, 400)
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    const missing = await get()
    assert.equal(missing.status, 404)

    const boardId = crypto.randomUUID()
    const otherGameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const otherPlayerId = crypto.randomUUID()
    const secondGamePlayerId = crypto.randomUUID()
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Get my player')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, starts_at)
        VALUES ($1, $3, '2020-01-01T00:00:00Z'), ($2, $3, '2020-01-01T00:00:00Z')
      `, [gameId, otherGameId, boardId])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3), ($4, $5, $6)
      `, [otherPlayerId, gameId, otherId, secondGamePlayerId, otherGameId, id])
      const hidden = await request(path, { gameId, userId: otherId, playerId: otherPlayerId }, token)
      assert.equal(hidden.status, 404)
      assert.deepEqual(hidden.body, missing.body)

      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      const lastRollAt = '2020-01-02T00:00:00.123Z'
      for (const [player, time] of [
        [playerId, lastRollAt],
        [playerId, '2020-01-01T23:59:59Z'],
        [otherPlayerId, '2020-01-03T00:00:00Z'],
      ]) {
        await db.query(`
          WITH roll AS (
            INSERT INTO public.dice_rolls (min, max, value) VALUES (1, 3, 2) RETURNING id
          ), event AS (
            INSERT INTO public.game_events (game_id) VALUES ($1) RETURNING id
          )
          INSERT INTO public.player_movements (player_id, dice_roll_id, event_id, created_at)
          SELECT $2, roll.id, event.id, $3 FROM roll CROSS JOIN event
        `, [gameId, player, time])
      }
      const response = await get()
      assert.equal(response.status, 200)
      assert.deepEqual(response.body, { gameId, playerId, lastRollAt })

      const noRolls = await request(path, { gameId: otherGameId }, token)
      assert.equal(noRolls.status, 200)
      assert.deepEqual(noRolls.body, { gameId: otherGameId, playerId: secondGamePlayerId, lastRollAt: null })
    } finally {
      await db.query(`
        WITH removed AS (
          DELETE FROM public.player_movements WHERE player_id IN ($1, $2) RETURNING dice_roll_id
        )
        DELETE FROM public.dice_rolls WHERE id IN (SELECT dice_roll_id FROM removed)
      `, [playerId, otherPlayerId])
      await db.query('DELETE FROM public.game_events WHERE game_id = $1', [gameId])
      await db.query('DELETE FROM public.players WHERE game_id IN ($1, $2)', [gameId, otherGameId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
