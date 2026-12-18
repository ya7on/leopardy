import { type Database, query } from '../../db.ts'
import type { PlayerMovement } from './models.ts'

type CreateInput = { playerId: string; diceRollId: string }

export function create(db: Database, { playerId, diceRollId }: CreateInput) {
  return query<PlayerMovement>(db, `
    INSERT INTO public.player_movements (player_id, dice_roll_id)
    VALUES ($1, $2)
    RETURNING *
  `, [playerId, diceRollId])
}
