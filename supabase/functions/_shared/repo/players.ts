import { type Database, query } from '../db.ts'
import { InternalServerError, NotFoundError } from '../error.ts'

export type Player = {
  id: string
  game_id: string
  user_id: string
  position: number
  coins: number
  created_at: Date
  updated_at: Date
}

type GetByUserIdInput = { userId: string; gameId: string }

export async function getByUserId(db: Database, { userId, gameId }: GetByUserIdInput): Promise<Player> {
  const [player] = await query<Player>(db, `
    SELECT p.*
    FROM public.players AS p
    JOIN public.games AS g ON g.id = p.game_id
    WHERE p.user_id = $1 AND p.game_id = $2
      AND g.starts_at <= NOW() AND g.finished_at IS NULL
  `, [userId, gameId])
  if (!player) throw new NotFoundError('Player not found')
  return player
}

type MoveInput = { playerId: string; steps: number }

export async function move(db: Database, { playerId, steps }: MoveInput): Promise<Player> {
  const [player] = await query<Player>(db, `
    UPDATE public.players
    SET position = position + $2, updated_at = NOW()
    WHERE id = $1
    RETURNING *
  `, [playerId, steps])
  if (!player) throw new InternalServerError('Player was not updated')
  return player
}
