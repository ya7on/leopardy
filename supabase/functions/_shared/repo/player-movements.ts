import { type Database, query } from '../db.ts'

export type PlayerMovement = {
  id: string
  player_id: string
  dice_roll_id: string
  created_at: Date
}

type CreateInput = { playerId: string; diceRollId: string }

export function create(db: Database, { playerId, diceRollId }: CreateInput) {
  return query<PlayerMovement>(db, `
    INSERT INTO public.player_movements (player_id, dice_roll_id)
    VALUES ($1, $2)
    RETURNING *
  `, [playerId, diceRollId])
}
