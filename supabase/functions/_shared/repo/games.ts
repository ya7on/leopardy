import type { QueryExecutor } from '../db.ts'
import { InternalServerError, NotFoundError } from '../error.ts'

export type GameRow = {
  id: string
  board_id: string
  name: string | null
  turn_number: number
  starts_at: Date
  finished_at: Date | null
  created_at: Date
  updated_at: Date
}

type GameWithActivityRow = GameRow & { is_active: boolean }

type GetInput = { gameId: string }

export async function get(db: QueryExecutor, { gameId }: GetInput): Promise<GameWithActivityRow> {
  const { rows } = await db.query<GameWithActivityRow>(`
    SELECT *, starts_at <= NOW() AND finished_at IS NULL AS is_active
    FROM public.games
    WHERE id = $1
  `, [gameId])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}

export async function getForUpdate(db: QueryExecutor, { gameId }: GetInput): Promise<GameWithActivityRow> {
  const { rows } = await db.query<GameWithActivityRow>(`
    SELECT *, starts_at <= NOW() AND finished_at IS NULL AS is_active
    FROM public.games
    WHERE id = $1
    FOR NO KEY UPDATE
  `, [gameId])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}

type UpdateInput = { id: string; turn_number: number; finished: boolean }

export async function update(db: QueryExecutor, game: UpdateInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    UPDATE public.games
    SET turn_number = $2, finished_at = CASE WHEN $3 THEN NOW() END, updated_at = NOW()
    WHERE id = $1
    RETURNING *
  `, [game.id, game.turn_number, game.finished])
  if (!rows[0]) throw new InternalServerError('Game was not updated')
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
