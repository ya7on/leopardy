import type { QueryExecutor } from '../db.ts'

export type InventoryEntryRow = {
  id: string
  player_id: string
  item_id: string
  created_at: Date
}

type ListByPlayerIdInput = { playerId: string; userId: string }

export async function listByPlayerId(
  db: QueryExecutor,
  { playerId, userId }: ListByPlayerIdInput,
): Promise<InventoryEntryRow[]> {
  const { rows } = await db.query<InventoryEntryRow>(`
    SELECT i.*
    FROM public.inventory AS i
    JOIN public.players AS p ON p.id = i.player_id
    WHERE i.player_id = $1 AND p.user_id = $2
    ORDER BY i.created_at, i.id
  `, [playerId, userId])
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
