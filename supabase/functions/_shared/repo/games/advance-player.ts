import { type Database, query } from '../../db.ts'

type PositionRow = { position: number }

export function advancePlayer(db: Database, playerId: string, steps: number) {
  return query<PositionRow>(db, `
    UPDATE public.players
    SET position = position + $2, updated_at = NOW()
    WHERE id = $1
    RETURNING position
  `, [playerId, steps])
}
