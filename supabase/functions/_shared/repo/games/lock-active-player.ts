import { type Database, query } from '../../db.ts'

type PlayerRow = { id: string }

export function lockActivePlayer(db: Database, userId: string, gameId: string) {
  return query<PlayerRow>(db, `
    SELECT p.id
    FROM public.players AS p
    JOIN public.games AS g ON g.id = p.game_id
    WHERE p.user_id = $1 AND p.game_id = $2
      AND g.starts_at <= NOW() AND g.finished_at IS NULL
    FOR UPDATE OF p FOR SHARE OF g
  `, [userId, gameId])
}
