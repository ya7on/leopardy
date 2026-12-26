import type { QueryExecutor } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type InventoryEntryRow = {
  id: string
  player_id: string
  item_id: string
  created_at: Date
}

type ListInput = { playerIds?: string[] }

export async function list(db: QueryExecutor, { playerIds }: ListInput = {}): Promise<InventoryEntryRow[]> {
  const { rows } = await db.query<InventoryEntryRow>(`
    SELECT *
    FROM public.inventory
    WHERE $1::UUID[] IS NULL OR player_id = ANY($1)
    ORDER BY created_at, id
  `, [playerIds])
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

type RemoveInput = { playerId: string; inventoryItemId: string }

export async function remove(
  db: QueryExecutor,
  { playerId, inventoryItemId }: RemoveInput,
): Promise<InventoryEntryRow> {
  const { rows } = await db.query<InventoryEntryRow>(`
    DELETE FROM public.inventory
    WHERE id = $1 AND player_id = $2
    RETURNING *
  `, [inventoryItemId, playerId])
  if (!rows[0]) throw new NotFoundError('Inventory item not found')
  return rows[0]
}
