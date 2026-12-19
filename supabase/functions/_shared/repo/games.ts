import type { QueryExecutor } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type GameRow = {
  id: string
  board_id: string
  name: string | null
  starts_at: Date
  finished_at: Date | null
  created_at: Date
  updated_at: Date
}

type GetInput = { gameId: string }

export async function get(db: QueryExecutor, { gameId }: GetInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    SELECT *
    FROM public.games
    WHERE id = $1
  `, [gameId])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}

type ListByUserIdInput = { userId: string }

export async function listByUserId(db: QueryExecutor, { userId }: ListByUserIdInput): Promise<GameRow[]> {
  const { rows } = await db.query<GameRow>(`
    SELECT g.*
    FROM public.games AS g
    JOIN public.players AS p ON p.game_id = g.id
    WHERE p.user_id = $1
    ORDER BY g.starts_at DESC, g.id
  `, [userId])
  return rows
}
