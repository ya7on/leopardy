import type { QueryExecutor } from '../db.ts'

export type ItemEventKind = 'add'

export type ItemEventRow = {
  id: string
  event_id: string
  kind: ItemEventKind
  player_id: string
  item_id: string
  created_at: Date
}

type CreateInput = { eventId: string; kind: ItemEventKind; playerId: string; itemId: string }

export async function create(db: QueryExecutor, { eventId, kind, playerId, itemId }: CreateInput): Promise<ItemEventRow> {
  const { rows } = await db.query<ItemEventRow>(`
    INSERT INTO public.item_events (event_id, kind, player_id, item_id)
    VALUES ($1, $2, $3, $4)
    RETURNING *
  `, [eventId, kind, playerId, itemId])
  return rows[0]
}
