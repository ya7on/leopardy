import type { QueryExecutor } from '../db.ts'
import { InternalServerError, NotFoundError } from '../error.ts'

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

export async function getForUpdate(db: QueryExecutor, { gameId }: GetInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    SELECT *
    FROM public.games
    WHERE id = $1
    FOR NO KEY UPDATE
  `, [gameId])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}

type FinishInput = { gameId: string }

export async function finish(db: QueryExecutor, { gameId }: FinishInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    UPDATE public.games
    SET finished_at = CLOCK_TIMESTAMP(), updated_at = CLOCK_TIMESTAMP()
    WHERE id = $1 AND finished_at IS NULL
    RETURNING *
  `, [gameId])
  if (!rows[0]) throw new InternalServerError('Game was not finished')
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
