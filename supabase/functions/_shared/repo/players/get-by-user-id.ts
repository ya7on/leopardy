import { type Database, query } from '../../db.ts'
import type { Player } from './models.ts'

type GetByUserIdInput = { userId: string; gameId: string }

export function getByUserId(db: Database, { userId, gameId }: GetByUserIdInput) {
  return query<Player>(db, `
    SELECT p.*
    FROM public.players AS p
    JOIN public.games AS g ON g.id = p.game_id
    WHERE p.user_id = $1 AND p.game_id = $2
      AND g.starts_at <= NOW() AND g.finished_at IS NULL
  `, [userId, gameId])
}
