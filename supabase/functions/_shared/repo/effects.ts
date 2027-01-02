import type { QueryExecutor } from '../db.ts'

export type EffectKind = 'cursed_dice' | 'golden_dice'

export type EffectRow = {
  player_id: string
  kind: EffectKind
  expires_round: number
}

type ListInput = { playerIds?: string[]; gameIds?: string[]; activeInRound?: number }

export async function list(db: QueryExecutor, { playerIds, gameIds, activeInRound }: ListInput = {}): Promise<EffectRow[]> {
  const { rows } = await db.query<EffectRow>(`
    SELECT *
    FROM public.player_effects
    WHERE ($1::UUID[] IS NULL OR player_id = ANY($1))
      AND ($2::UUID[] IS NULL OR player_id IN (SELECT id FROM public.players WHERE game_id = ANY($2)))
      AND ($3::INTEGER IS NULL OR expires_round > $3)
    ORDER BY player_id, kind
  `, [playerIds, gameIds, activeInRound])
  return rows
}

type UpsertInput = { playerId: string; kind: EffectKind; expiresRound: number }

export async function upsert(db: QueryExecutor, { playerId, kind, expiresRound }: UpsertInput): Promise<EffectRow> {
  const { rows } = await db.query<EffectRow>(`
    INSERT INTO public.player_effects (player_id, kind, expires_round)
    VALUES ($1, $2, $3)
    ON CONFLICT (player_id, kind) DO UPDATE
    SET expires_round = GREATEST(player_effects.expires_round, EXCLUDED.expires_round)
    RETURNING *
  `, [playerId, kind, expiresRound])
  return rows[0]
}

type RemoveInput = { playerId: string; kind: EffectKind }

export async function remove(db: QueryExecutor, { playerId, kind }: RemoveInput): Promise<EffectRow | null> {
  const { rows } = await db.query<EffectRow>(`
    DELETE FROM public.player_effects
    WHERE player_id = $1 AND kind = $2
    RETURNING *
  `, [playerId, kind])
  return rows[0] ?? null
}

type RemoveExpiredInput = { gameId: string; round: number }

export async function removeExpired(db: QueryExecutor, { gameId, round }: RemoveExpiredInput): Promise<EffectRow[]> {
  const { rows } = await db.query<EffectRow>(`
    DELETE FROM public.player_effects
    WHERE player_id IN (SELECT id FROM public.players WHERE game_id = $1)
      AND expires_round <= $2
    RETURNING *
  `, [gameId, round])
  return rows
}
