import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-games'

Deno.test('list-games requires game.play and lists only the caller’s games across all stages', async () => {
  assert.equal((await request(path, {})).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const list = () => request(path, { userId: otherId }, token)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, {}, token, 'PUT')).status, 400)

    const boardId = crypto.randomUUID()
    const upcoming = crypto.randomUUID()
    const active = crypto.randomUUID()
    const finished = crypto.randomUUID()
    const other = crypto.randomUUID()
    const tomorrow = new Date(Date.now() + 86_400_000).toISOString()
    const yesterday = new Date(Date.now() - 86_400_000).toISOString()
    const past = '2020-01-01T00:00:00.000Z'
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'List games')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, name, starts_at, finished_at, turn_number) VALUES
          ($1, $5, 'Active', $6, NULL, 2),
          ($2, $5, NULL, $7, NULL, DEFAULT),
          ($3, $5, 'Finished', $8, $6, 6),
          ($4, $5, 'Other', $6, NULL, DEFAULT)
      `, [active, upcoming, finished, other, boardId, yesterday, tomorrow, past])
      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [other, otherId])
      const empty = await request(path, undefined, token)
      assert.equal(empty.status, 200)
      assert.deepEqual(empty.body, { games: [] })

      await db.query(`
        INSERT INTO public.players (game_id, user_id) VALUES ($1, $4), ($2, $4), ($3, $4), ($1, $5)
      `, [active, upcoming, finished, id, otherId])
      const response = await list()
      assert.equal(response.status, 200)
      assert.deepEqual(response.body, {
        games: [
          { id: upcoming, boardId, name: null, turnNumber: 0, startsAt: tomorrow, finishedAt: null },
          { id: active, boardId, name: 'Active', turnNumber: 2, startsAt: yesterday, finishedAt: null },
          { id: finished, boardId, name: 'Finished', turnNumber: 6, startsAt: past, finishedAt: yesterday },
        ],
      })

      await db.query('DELETE FROM private.user_roles WHERE user_id = $1', [id])
      assert.equal((await list()).status, 403)
    } finally {
      await db.query('DELETE FROM public.players WHERE user_id IN ($1, $2)', [id, otherId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
