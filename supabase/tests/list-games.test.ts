import assert from 'node:assert/strict'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-games'

Deno.test('list-games requires a session and lists only the caller’s games across all stages', async () => {
  assert.equal((await request(path, {})).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    assert.equal((await request(path, {}, token, 'PUT')).status, 400)

    const boardId = crypto.randomUUID()
    const [active, prepared] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    const finished = crypto.randomUUID()
    const other = crypto.randomUUID()
    const list = () => request(path, { userId: otherId, userIds: [otherId], ids: [other] }, token)
    const activeStart = '2020-01-05T00:00:00.000Z'
    const finishedStart = '2020-01-03T00:00:00.000Z'
    const finishedAt = '2020-01-04T00:00:00.000Z'
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (
          id, board_id, created_by, join_code, name, created_at, started_at, finished_at, turn_number, state
        )
        VALUES
          ($2, $5, $9, 'LST222', NULL, '2020-01-01', NULL, NULL, DEFAULT, '{"type":"lobby"}'),
          ($1, $5, $10, 'LST223', 'Active', '2020-01-01', $6, NULL, 2, '{"type":"lobby"}'),
          ($3, $5, $9, 'LST224', 'Finished', '2020-01-02', $7, $8, 6, '{"type":"lobby"}'),
          ($4, $5, $10, 'LST225', 'Other', NOW(), NULL, NULL, DEFAULT, '{"type":"lobby"}')
      `, [active, prepared, finished, other, boardId, activeStart, finishedStart, finishedAt, id, otherId])
      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [other, otherId])
      const empty = await request(path, undefined, token)
      assert.equal(empty.status, 200)
      assert.deepEqual(empty.body, { games: [] })

      const current = await players.create(db, { gameId: active, userId: id })
      const winner = await players.create(db, { gameId: finished, userId: id })
      await players.create(db, { gameId: prepared, userId: id })
      await players.create(db, { gameId: active, userId: otherId })
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        active, { type: 'player_turn', round: 2, player_id: current.id },
      ])
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        finished, { type: 'finished', winner_id: winner.id },
      ])
      const response = await list()
      assert.equal(response.status, 200)
      assert.deepEqual(response.body, {
        games: [
          {
            id: finished, boardId, createdBy: id, joinCode: 'LST224', name: 'Finished',
            state: { type: 'finished', winnerId: winner.id }, turnNumber: 6, startedAt: finishedStart, finishedAt,
          },
          {
            id: active, boardId, createdBy: otherId, joinCode: 'LST223', name: 'Active',
            state: { type: 'player_turn', round: 2, playerId: current.id },
            turnNumber: 2, startedAt: activeStart, finishedAt: null,
          },
          {
            id: prepared, boardId, createdBy: id, joinCode: 'LST222', name: null,
            state: { type: 'lobby' }, turnNumber: 0, startedAt: null, finishedAt: null,
          },
        ],
      })

      await db.query('UPDATE public.games SET started_at = NOW(), updated_at = NOW() WHERE id = $1', [prepared])
      const afterStart = await list()
      assert.equal(afterStart.status, 200)
      assert.equal(afterStart.body.games[2].id, prepared)
      assert.equal(afterStart.body.games[2].joinCode, 'LST222')
      assert.ok(afterStart.body.games[2].startedAt)

      await db.query('DELETE FROM public.players WHERE user_id = $1', [id])
      const afterLeaving = await list()
      assert.equal(afterLeaving.status, 200)
      assert.deepEqual(afterLeaving.body, { games: [] })
    } finally {
      await db.query('DELETE FROM public.players WHERE user_id IN ($1, $2)', [id, otherId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
