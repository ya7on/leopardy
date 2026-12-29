import type { QueryExecutor } from '../db.ts'
import { InternalServerError, NotFoundError } from '../error.ts'

export type GameState =
  | { type: 'lobby' }
  | { type: 'player_turn'; round: number; playerId: string }
  | { type: 'finished'; winnerId: string }

export type GameRow = {
  id: string
  board_id: string
  created_by: string
  join_code: string
  name: string | null
  state: GameState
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

type CreateInput = { boardId: string; createdBy: string; joinCode: string; name: string | null; state: GameState }

export async function tryCreate(
  db: QueryExecutor,
  { boardId, createdBy, joinCode, name, state }: CreateInput,
): Promise<GameRow | null> {
  const { rows } = await db.query<GameRow>(`
    INSERT INTO public.games (board_id, created_by, join_code, name, state)
    VALUES ($1, $2, $3, $4, $5)
    ON CONFLICT (join_code) DO NOTHING
    RETURNING *
  `, [boardId, createdBy, joinCode, name, state])
  return rows[0] ?? null
}

type UpdateInput = {
  id: string
  board_id: string
  name: string | null
  state: GameState
  turn_number: number
  started: boolean
  finished: boolean
}

export async function update(db: QueryExecutor, game: UpdateInput): Promise<GameRow> {
  const { rows } = await db.query<GameRow>(`
    UPDATE public.games
    SET board_id = $2, name = $3, state = $4, turn_number = $5,
        started_at = CASE WHEN $6 THEN NOW() ELSE started_at END,
        finished_at = CASE WHEN $7 THEN NOW() ELSE finished_at END,
        updated_at = NOW()
    WHERE id = $1
    RETURNING *
  `, [game.id, game.board_id, game.name, game.state, game.turn_number, game.started, game.finished])
  if (!rows[0]) throw new InternalServerError('Game was not updated')
  return rows[0]
}

type ListInput = { ids?: string[] }

export async function list(db: QueryExecutor, { ids }: ListInput = {}): Promise<GameRow[]> {
  const { rows } = await db.query<GameRow>(`
    SELECT *
    FROM public.games
    WHERE $1::UUID[] IS NULL OR id = ANY($1)
    ORDER BY created_at DESC, id
  `, [ids])
  return rows
}
