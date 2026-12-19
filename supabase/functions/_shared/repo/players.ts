import type { QueryExecutor } from '../db.ts'
import { InternalServerError, NotFoundError } from '../error.ts'

export type PlayerRow = {
  id: string
  game_id: string
  user_id: string
  position: number
  coins: number
  created_at: Date
  updated_at: Date
}

type IsParticipantInput = { gameId: string; userId: string }

export async function isParticipant(db: QueryExecutor, { gameId, userId }: IsParticipantInput): Promise<boolean> {
  const { rows } = await db.query<{ is_participant: boolean }>(`
    SELECT EXISTS (
      SELECT 1
      FROM public.players
      WHERE game_id = $1 AND user_id = $2
    ) AS is_participant
  `, [gameId, userId])
  return rows[0].is_participant
}

type ListByGameIdInput = { gameId: string }

export async function listByGameId(db: QueryExecutor, { gameId }: ListByGameIdInput): Promise<PlayerRow[]> {
  const { rows } = await db.query<PlayerRow>(`
    SELECT *
    FROM public.players
    WHERE game_id = $1
    ORDER BY created_at, id
  `, [gameId])
  return rows
}

type GetByUserIdInput = { userId: string; gameId: string }

export async function getByUserId(db: QueryExecutor, { userId, gameId }: GetByUserIdInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    SELECT *
    FROM public.players
    WHERE user_id = $1 AND game_id = $2
  `, [userId, gameId])
  if (!rows[0]) throw new NotFoundError('Player not found')
  return rows[0]
}

export type PlayerWithLastRollRow = {
  id: string
  last_roll_at: Date | null
}

type GetWithLastRollInput = { gameId: string; userId: string }

export async function getWithLastRoll(
  db: QueryExecutor,
  { gameId, userId }: GetWithLastRollInput,
): Promise<PlayerWithLastRollRow> {
  const { rows } = await db.query<PlayerWithLastRollRow>(`
    SELECT p.id, MAX(m.created_at) AS last_roll_at
    FROM public.players AS p
    LEFT JOIN public.player_movements AS m ON m.player_id = p.id
    WHERE p.game_id = $1 AND p.user_id = $2
    GROUP BY p.id
  `, [gameId, userId])
  if (!rows[0]) throw new NotFoundError('Player not found')
  return rows[0]
}

type MovePositionInput = { playerId: string; userId: string; steps: number }

export async function movePosition(db: QueryExecutor, { playerId, userId, steps }: MovePositionInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    UPDATE public.players
    SET position = position + $3, updated_at = CLOCK_TIMESTAMP()
    WHERE id = $1 AND user_id = $2
    RETURNING *
  `, [playerId, userId, steps])
  if (!rows[0]) throw new InternalServerError('Player was not updated')
  return rows[0]
}

type AdjustCoinsInput = { playerId: string; userId: string; amount: number }

export async function adjustCoins(db: QueryExecutor, { playerId, userId, amount }: AdjustCoinsInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    UPDATE public.players
    SET coins = coins + $3, updated_at = CLOCK_TIMESTAMP()
    WHERE id = $1 AND user_id = $2
    RETURNING *
  `, [playerId, userId, amount])
  if (!rows[0]) throw new InternalServerError('Player was not updated')
  return rows[0]
}
