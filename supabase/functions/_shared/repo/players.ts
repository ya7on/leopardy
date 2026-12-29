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

type ListInput = { gameIds?: string[]; userIds?: string[] }

export async function list(db: QueryExecutor, { gameIds, userIds }: ListInput = {}): Promise<PlayerRow[]> {
  const { rows } = await db.query<PlayerRow>(`
    SELECT *
    FROM public.players
    WHERE ($1::UUID[] IS NULL OR game_id = ANY($1))
      AND ($2::UUID[] IS NULL OR user_id = ANY($2))
    ORDER BY created_at, id
  `, [gameIds, userIds])
  return rows
}

type GetInput = { playerId: string; gameId: string }

export async function getForUpdate(db: QueryExecutor, { playerId, gameId }: GetInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    SELECT *
    FROM public.players
    WHERE id = $1 AND game_id = $2
    FOR UPDATE
  `, [playerId, gameId])
  if (!rows[0]) throw new NotFoundError('Player not found')
  return rows[0]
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

export async function getByUserIdForUpdate(db: QueryExecutor, { userId, gameId }: GetByUserIdInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    SELECT *
    FROM public.players
    WHERE user_id = $1 AND game_id = $2
    FOR UPDATE
  `, [userId, gameId])
  if (!rows[0]) throw new NotFoundError('Player not found')
  return rows[0]
}

type CreateInput = { gameId: string; userId: string }

export async function create(db: QueryExecutor, { gameId, userId }: CreateInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    INSERT INTO public.players (game_id, user_id)
    VALUES ($1, $2)
    RETURNING *
  `, [gameId, userId])
  return rows[0]
}

type UpdateInput = { id: string; position: number; coins: number }

export async function update(db: QueryExecutor, player: UpdateInput): Promise<PlayerRow> {
  const { rows } = await db.query<PlayerRow>(`
    UPDATE public.players
    SET position = $2, coins = $3, updated_at = NOW()
    WHERE id = $1
    RETURNING *
  `, [player.id, player.position, player.coins])
  if (!rows[0]) throw new InternalServerError('Player was not updated')
  return rows[0]
}
