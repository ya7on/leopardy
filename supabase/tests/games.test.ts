import assert from 'node:assert/strict'
import * as games from '../functions/_shared/repo/games.ts'
import { createBoard, withUsers } from './local-supabase.ts'

Deno.test('games.list filters by game IDs and returns each game once, newest first', async () => {
  await withUsers(async (db, { id }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_games')
      const boardId = crypto.randomUUID()
      await createBoard(tx, boardId)
      const { rows: [older, newer] } = await tx.query<games.GameRow>(`
        INSERT INTO public.games (board_id, created_by, join_code, created_at, state)
        VALUES
          ($1, $2, 'LST222', '2020-01-01', '{"type":"lobby"}'),
          ($1, $2, 'LST223', '2020-01-02', '{"type":"lobby"}')
        RETURNING *
      `, [boardId, id])

      const all = await games.list(tx)
      assert.deepEqual(all.filter(row => row.board_id === boardId), [newer, older])
      assert.deepEqual(await games.list(tx, { ids: [older.id] }), [older])
      assert.deepEqual(await games.list(tx, { ids: [older.id, newer.id, older.id] }), [newer, older])
      assert.deepEqual(await games.list(tx, { ids: [] }), [])
      await tx.query('ROLLBACK TO SAVEPOINT original_games')
    })
  })
})
