import assert from 'node:assert/strict'
import * as inventory from '../functions/_shared/repo/inventory.ts'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, withUsers } from './local-supabase.ts'

Deno.test('inventory.list filters by player IDs and returns each copy once, oldest first', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_inventory')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'BAG222', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      const player = await players.create(tx, { gameId, userId: id })
      const other = await players.create(tx, { gameId, userId: otherId })
      const { rows: [cursedDice] } = await tx.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      const { rows: [first, second, third] } = await tx.query<inventory.InventoryEntryRow>(`
        INSERT INTO public.inventory (player_id, item_id, created_at)
        VALUES ($1, $3, '2020-01-01'), ($2, $3, '2020-01-02'), ($1, $3, '2020-01-03')
        RETURNING *
      `, [player.id, other.id, cursedDice.id])

      const all = await inventory.list(tx)
      const playerIds = [other.id, player.id, player.id]
      assert.deepEqual(all.filter(row => playerIds.includes(row.player_id)), [first, second, third])
      assert.deepEqual(await inventory.list(tx, { playerIds: [player.id] }), [first, third])
      assert.deepEqual(await inventory.list(tx, { playerIds }), [first, second, third])
      assert.deepEqual(await inventory.list(tx, { playerIds: [] }), [])
      await tx.query('ROLLBACK TO SAVEPOINT original_inventory')
    })
  })
})
