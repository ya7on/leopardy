import type { QueryExecutor } from '../db.ts'

export type PlayerMovementRow = {
  id: string
  player_id: string
  dice_roll_id: string
  event_id: string
  created_at: Date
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
