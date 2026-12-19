import type { QueryExecutor } from '../db.ts'

export type PlayerMovementRow = {
  id: string
  player_id: string
  dice_roll_id: string
  event_id: string
  created_at: Date
}

type FindLastByPlayerIdInput = { playerId: string }

export async function findLastByPlayerId(
  db: QueryExecutor,
  { playerId }: FindLastByPlayerIdInput,
): Promise<PlayerMovementRow | null> {
  const { rows } = await db.query<PlayerMovementRow>(`
    SELECT *
    FROM public.player_movements
    WHERE player_id = $1
    ORDER BY created_at DESC
    LIMIT 1
  `, [playerId])
  return rows[0] ?? null
}

type CreateInput = { playerId: string; diceRollId: string; eventId: string }

export async function create(db: QueryExecutor, { playerId, diceRollId, eventId }: CreateInput): Promise<PlayerMovementRow> {
  const { rows } = await db.query<PlayerMovementRow>(`
    INSERT INTO public.player_movements (player_id, dice_roll_id, event_id)
    VALUES ($1, $2, $3)
    RETURNING *
  `, [playerId, diceRollId, eventId])
  return rows[0]
}
