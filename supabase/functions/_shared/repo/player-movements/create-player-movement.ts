import { type Database, query } from '../../db.ts'

type MovementRow = { id: string }

export function createPlayerMovement(db: Database, playerId: string, rollId: string) {
  return query<MovementRow>(db, `
    INSERT INTO public.player_movements (player_id, dice_roll_id)
    VALUES ($1, $2)
    RETURNING id
  `, [playerId, rollId])
}
