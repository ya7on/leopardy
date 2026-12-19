import type { QueryExecutor } from '../db.ts'

export type PlayerMovementRow = {
  id: string
  player_id: string
  dice_roll_id: string
  event_id: string
  created_at: Date
}

type FindLastRollAtInput = { playerId: string }

export async function findLastRollAt(db: QueryExecutor, { playerId }: FindLastRollAtInput): Promise<Date | null> {
  const { rows } = await db.query<{ last_roll_at: Date | null }>(`
    SELECT MAX(created_at) AS last_roll_at
    FROM public.player_movements
    WHERE player_id = $1
  `, [playerId])
  return rows[0].last_roll_at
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
