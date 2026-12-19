import type { QueryExecutor } from '../db.ts'

export type InventoryEntryRow = {
  id: string
  player_id: string
  item_id: string
  created_at: Date
}

type ListByPlayerIdInput = { playerId: string }

export async function listByPlayerId(
  db: QueryExecutor,
  { playerId }: ListByPlayerIdInput,
): Promise<InventoryEntryRow[]> {
  const { rows } = await db.query<InventoryEntryRow>(`
    SELECT *
    FROM public.inventory
    WHERE player_id = $1
    ORDER BY created_at, id
  `, [playerId])
  return rows
}

type CreateInput = { playerId: string; itemId: string }

export async function create(db: QueryExecutor, { playerId, itemId }: CreateInput): Promise<InventoryEntryRow> {
  const { rows } = await db.query<InventoryEntryRow>(`
    INSERT INTO public.inventory (player_id, item_id)
    VALUES ($1, $2)
    RETURNING *
  `, [playerId, itemId])
  return rows[0]
}
