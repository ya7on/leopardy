import assert from 'node:assert/strict'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/get-game'

Deno.test('get-game requires a session and returns only the requested game for its players', async () => {
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const preparedId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const get = () => request(path, { gameId }, token)
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, undefined, token)).status, 400)
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    const missing = await get()
    assert.equal(missing.status, 404)
    assert.equal(missing.body.code, 'NOT_FOUND')

    const startedAt = '2020-01-01T00:00:00.000Z'
    const finishedAt = '2020-01-02T00:00:00.000Z'
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (
          id, board_id, created_by, join_code, name, started_at, finished_at, turn_number, state
        )
        VALUES
          ($1, $3, $6, 'GET222', 'Finished', $4, $5, 8, '{"type":"lobby"}'),
          ($2, $3, $7, 'GET223', NULL, NULL, NULL, DEFAULT, '{"type":"lobby"}')
      `, [gameId, preparedId, boardId, startedAt, finishedAt, otherId, id])
      await db.query(`
        INSERT INTO public.players (game_id, user_id) VALUES ($1, $2), ($3, $4)
      `, [gameId, otherId, preparedId, id])
      const hidden = await request(path, { gameId, userId: otherId }, token)
      assert.equal(hidden.status, 404)
      assert.deepEqual(hidden.body, missing.body)

      const prepared = await request(path, { gameId: preparedId }, token)
      assert.equal(prepared.status, 200)
      assert.deepEqual(prepared.body, {
        game: {
          id: preparedId, boardId, createdBy: id, joinCode: 'GET223', name: null,
          state: { type: 'lobby' }, turnNumber: 0, startedAt: null, finishedAt: null,
        },
      })

      const winner = await players.create(db, { gameId, userId: id })
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'finished', winnerId: winner.id },
      ])
      const finished = await get()
      assert.equal(finished.status, 200)
      assert.deepEqual(finished.body, {
        game: {
          id: gameId, boardId, createdBy: otherId, joinCode: 'GET222', name: 'Finished',
          state: { type: 'finished', winnerId: winner.id }, turnNumber: 8, startedAt, finishedAt,
        },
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

Deno.test('get-game rejects invalid player UUIDs in the saved state', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    const created = await request('/functions/v1/create-game', { boardId }, token)
    const gameId = created.body.game.id
    try {
      for (const state of [
        { type: 'player_turn', round: 1, playerId: '00000000-0000-4000-1000-000000000001' },
        { type: 'finished', winnerId: 'bad' },
      ]) {
        await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [gameId, state])
        const response = await request(path, { gameId }, token)
        assert.equal(response.status, 500)
        assert.deepEqual(response.body, { code: 'INTERNAL_ERROR', message: 'Internal server error' })
      }
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})
