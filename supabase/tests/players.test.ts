import assert from 'node:assert/strict'
import { NotFoundError } from '../functions/_shared/error.ts'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, withUsers } from './local-supabase.ts'

Deno.test('player queries keep turn order and limit row locks to the specified game', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_players')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const otherGameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $3, $4, 'PLY222', '{"type":"lobby"}'), ($2, $3, $4, 'PLY223', '{"type":"lobby"}')
      `, [gameId, otherGameId, boardId, id])
      const { rows: [first, second, third] } = await tx.query<players.PlayerRow>(`
        INSERT INTO public.players (game_id, user_id, created_at)
        VALUES ($1, $3, '2020-01-01'), ($1, $4, '2020-01-02'), ($2, $3, '2020-01-03')
        RETURNING *
      `, [gameId, otherGameId, id, otherId])

      const all = await players.list(tx)
      assert.deepEqual(all.filter(row => row.game_id === gameId || row.game_id === otherGameId), [first, second, third])
      assert.deepEqual(await players.list(tx, { gameIds: [gameId] }), [first, second])
      assert.deepEqual(await players.list(tx, { gameIds: [otherGameId, gameId, gameId] }), [first, second, third])
      assert.deepEqual(await players.list(tx, { gameIds: [] }), [])
      assert.deepEqual(await players.list(tx, { userIds: [id] }), [first, third])
      assert.deepEqual(await players.list(tx, { userIds: [otherId, id] }), [first, second, third])
      assert.deepEqual(await players.list(tx, { gameIds: [gameId], userIds: [id] }), [first])
      assert.deepEqual(await players.list(tx, { userIds: [] }), [])

      assert.deepEqual(await players.getByUserIdForUpdate(tx, { gameId, userId: id }), first)
      assert.deepEqual(await players.getByUserIdForUpdate(tx, { gameId: otherGameId, userId: id }), third)
      assert.deepEqual(await players.getForUpdate(tx, { gameId, playerId: second.id }), second)
      await assert.rejects(players.getForUpdate(tx, { gameId, playerId: third.id }), NotFoundError)
      await assert.rejects(players.getForUpdate(tx, { gameId, playerId: otherId }), NotFoundError)
      await tx.query('ROLLBACK TO SAVEPOINT original_players')
    })
  })
})
