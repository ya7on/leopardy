import { type Database, query } from '../db.ts'
import { InternalServerError } from '../error.ts'

export type PlayerMovement = {
  id: string
  player_id: string
  dice_roll_id: string
  created_at: Date
}

type CreateInput = { playerId: string; diceRollId: string }

export async function create(db: Database, { playerId, diceRollId }: CreateInput): Promise<PlayerMovement> {
  const [movement] = await query<PlayerMovement>(db, `
    INSERT INTO public.player_movements (player_id, dice_roll_id)
    VALUES ($1, $2)
    RETURNING *
  `, [playerId, diceRollId])
  if (!movement) throw new InternalServerError('Movement was not created')
  return movement
}
