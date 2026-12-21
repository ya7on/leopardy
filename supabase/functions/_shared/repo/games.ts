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

// Keep the original timestamp precision when writing the whole game back.
type GameForUpdateRow = Pick<GameRow, 'id' | 'board_id' | 'name' | 'turn_number'> & {
  starts_at: string
  finished_at: string | null
}

export async function getForUpdate(db: QueryExecutor, { gameId }: GetInput): Promise<GameForUpdateRow> {
  const { rows } = await db.query<GameForUpdateRow>(`
    SELECT id, board_id, name, turn_number,
           TO_JSON(starts_at) AS starts_at, TO_JSON(finished_at) AS finished_at
    FROM public.games
    WHERE id = $1
    FOR NO KEY UPDATE
  `, [gameId])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}

type UpdateInput = GameForUpdateRow

export async function update(db: QueryExecutor, game: UpdateInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    UPDATE public.games
    SET board_id = $2, name = $3, turn_number = $4, starts_at = $5, finished_at = $6,
        updated_at = CLOCK_TIMESTAMP()
    WHERE id = $1
    RETURNING *
  `, [game.id, game.board_id, game.name, game.turn_number, game.starts_at, game.finished_at])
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
