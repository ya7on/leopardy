import assert from 'node:assert/strict'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, withUsers } from './local-supabase.ts'

Deno.test('players.list matches any value in each supplied filter and keeps turn order', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_players')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const otherGameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code)
        VALUES ($1, $3, $4, 'PLY222'), ($2, $3, $4, 'PLY223')
      `, [gameId, otherGameId, boardId, id])
      const { rows: [first, second, third] } = await tx.query<players.PlayerRow>(`
        INSERT INTO public.players (game_id, user_id, position, coins, created_at)
        VALUES ($1, $3, 0, 0, '2020-01-01'), ($1, $4, 2, 7, '2020-01-02'), ($2, $3, 2, 0, '2020-01-03')
        RETURNING *
      `, [gameId, otherGameId, id, otherId])

      const all = await players.list(tx)
      assert.deepEqual(all.filter(row => row.game_id === gameId || row.game_id === otherGameId), [first, second, third])
      assert.deepEqual(await players.list(tx, { ids: [third.id, first.id, first.id] }), [first, third])
      assert.deepEqual(await players.list(tx, { gameIds: [otherGameId, gameId], userIds: [id] }), [first, third])
      assert.deepEqual(await players.list(tx, { gameIds: [gameId], positions: [0, 2], coins: [7] }), [second])
      assert.deepEqual(await players.list(tx, { userIds: [id, otherId], positions: [2], coins: [0] }), [third])
      assert.deepEqual(await players.list(tx, { gameIds: [gameId], userIds: [] }), [])
      await tx.query('ROLLBACK TO SAVEPOINT original_players')
    })
  })
})
