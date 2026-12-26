import type { QueryExecutor } from '../db.ts'
import { InternalServerError, NotFoundError } from '../error.ts'

export type GameRow = {
  id: string
  board_id: string
  created_by: string
  join_code: string
  name: string | null
  turn_number: number
  started_at: Date | null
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

type GetByJoinCodeInput = { joinCode: string }

export async function getByJoinCodeForUpdate(db: QueryExecutor, { joinCode }: GetByJoinCodeInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    SELECT *
    FROM public.games
    WHERE join_code = $1
    FOR NO KEY UPDATE
  `, [joinCode])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}

type CreateInput = { boardId: string; createdBy: string; joinCode: string; name: string | null }

export async function tryCreate(
  db: QueryExecutor,
  { boardId, createdBy, joinCode, name }: CreateInput,
): Promise<GameRow | null> {
  const { rows } = await db.query<GameRow>(`
    INSERT INTO public.games (board_id, created_by, join_code, name)
    VALUES ($1, $2, $3, $4)
    ON CONFLICT (join_code) DO NOTHING
    RETURNING *
  `, [boardId, createdBy, joinCode, name])
  return rows[0] ?? null
}

type UpdateInput = {
  id: string
  board_id: string
  name: string | null
  turn_number: number
  started: boolean
  finished: boolean
}

export async function update(db: QueryExecutor, game: UpdateInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    UPDATE public.games
    SET board_id = $2, name = $3, turn_number = $4,
        started_at = CASE WHEN $5 THEN NOW() ELSE started_at END,
        finished_at = CASE WHEN $6 THEN NOW() ELSE finished_at END,
        updated_at = NOW()
    WHERE id = $1
    RETURNING *
  `, [game.id, game.board_id, game.name, game.turn_number, game.started, game.finished])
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
    ORDER BY g.created_at DESC, g.id
  `, [userId])
  return rows
}
