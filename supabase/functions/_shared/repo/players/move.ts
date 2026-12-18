import { type Database, query } from '../../db.ts'
import type { Player } from './models.ts'

type MoveInput = { playerId: string; steps: number }

export function move(db: Database, { playerId, steps }: MoveInput) {
  return query<Player>(db, `
    UPDATE public.players
    SET position = position + $2, updated_at = NOW()
    WHERE id = $1
    RETURNING *
  `, [playerId, steps])
}
