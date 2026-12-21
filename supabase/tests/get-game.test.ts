import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/get-game'

Deno.test('get-game requires game.play and returns only the requested game for its players', async () => {
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const upcomingId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const get = () => request(path, { gameId }, token)
    assert.equal((await get()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, undefined, token)).status, 400)
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    const missing = await get()
    assert.equal(missing.status, 404)
    assert.equal(missing.body.code, 'NOT_FOUND')

    const startsAt = '2020-01-01T00:00:00.000Z'
    const finishedAt = '2020-01-02T00:00:00.000Z'
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString()
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Get game')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, name, starts_at, finished_at, turn_number) VALUES
          ($1, $3, 'Finished', $4, $5, 8),
          ($2, $3, NULL, $6, NULL, DEFAULT)
      `, [gameId, upcomingId, boardId, startsAt, finishedAt, tomorrow])
      await db.query(`
        INSERT INTO public.players (game_id, user_id) VALUES ($1, $2), ($3, $4)
      `, [gameId, otherId, upcomingId, id])
      const hidden = await request(path, { gameId, userId: otherId }, token)
      assert.equal(hidden.status, 404)
      assert.deepEqual(hidden.body, missing.body)

      const upcoming = await request(path, { gameId: upcomingId }, token)
      assert.equal(upcoming.status, 200)
      assert.deepEqual(upcoming.body, {
        game: { id: upcomingId, boardId, name: null, turnNumber: 0, startsAt: tomorrow, finishedAt: null },
      })

      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [gameId, id])
      const finished = await get()
      assert.equal(finished.status, 200)
      assert.deepEqual(finished.body, {
        game: { id: gameId, boardId, name: 'Finished', turnNumber: 8, startsAt, finishedAt },
      })

      await db.query('DELETE FROM public.players WHERE game_id = $1 AND user_id = $2', [gameId, id])
      assert.equal((await get()).status, 404, 'Access ends when the caller leaves this game')
    } finally {
      await db.query('DELETE FROM public.players WHERE user_id IN ($1, $2)', [id, otherId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
