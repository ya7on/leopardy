import type { QueryExecutor } from '../db.ts'

export type InventoryEntry = {
  id: string
  player_id: string
  item_id: string
  created_at: Date
}

type CreateInput = { playerId: string; itemId: string }

export async function create(db: QueryExecutor, { playerId, itemId }: CreateInput): Promise<InventoryEntry> {
  const { rows } = await db.query<InventoryEntry>(`
    INSERT INTO public.inventory (player_id, item_id)
    VALUES ($1, $2)
    RETURNING *
  `, [playerId, itemId])
  return rows[0]
}
