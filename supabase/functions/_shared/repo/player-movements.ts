import type { QueryExecutor } from '../db.ts'

export type PlayerMovement = {
  id: string
  player_id: string
  dice_roll_id: string
  created_at: Date
}

type CreateInput = { playerId: string; diceRollId: string }

export async function create(db: QueryExecutor, { playerId, diceRollId }: CreateInput): Promise<PlayerMovement> {
  const { rows } = await db.query<PlayerMovement>(`
    INSERT INTO public.player_movements (player_id, dice_roll_id)
    VALUES ($1, $2)
    RETURNING *
  `, [playerId, diceRollId])
  return rows[0]
}
