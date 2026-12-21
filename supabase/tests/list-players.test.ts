import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-players'

Deno.test('list-players requires game.play and lists only players of a game the caller joined', async () => {
  const gameId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const list = () => request(path, { gameId }, token)
    assert.equal((await list()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, {}, token)).status, 400)
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    assert.equal((await request(path, { gameId: [gameId] }, token)).status, 400)
    const missing = await list()
    assert.equal(missing.status, 404)

    const boardId = crypto.randomUUID()
    const otherGameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const otherPlayerId = crypto.randomUUID()
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'List players')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $3, NOW()), ($2, $3, NOW())
      `, [gameId, otherGameId, boardId])
      await db.query(`
        INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)
      `, [otherGameId, id])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, position, coins, created_at)
        VALUES ($1, $2, $3, 4, 12, '2020-01-02T00:00:00Z')
      `, [otherPlayerId, gameId, otherId])
      const hidden = await request(path, { gameId, userId: otherId }, token)
      assert.equal(hidden.status, 404)
      assert.deepEqual(hidden.body, missing.body)

      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, position, coins, created_at)
        VALUES ($1, $2, $3, 2, 7, '2020-01-01T00:00:00Z')
      `, [playerId, gameId, id])
      const response = await list()
      assert.equal(response.status, 200)
      assert.deepEqual(response.body, {
        players: [
          { id: playerId, userId: id, position: 2, coins: 7 },
          { id: otherPlayerId, userId: otherId, position: 4, coins: 12 },
        ],
      })
    } finally {
      await db.query('DELETE FROM public.players WHERE user_id IN ($1, $2)', [id, otherId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
