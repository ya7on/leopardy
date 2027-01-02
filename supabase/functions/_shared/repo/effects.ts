import type { QueryExecutor } from '../db.ts'

export type EffectKind = 'cursed_dice' | 'golden_dice'

export type EffectRow = {
  player_id: string
  kind: EffectKind
  remaining_turns: number
}

type ListInput = { playerIds?: string[]; gameIds?: string[] }

export async function list(db: QueryExecutor, { playerIds, gameIds }: ListInput = {}): Promise<EffectRow[]> {
  const { rows } = await db.query<EffectRow>(`
    SELECT *
    FROM public.player_effects
    WHERE ($1::UUID[] IS NULL OR player_id = ANY($1))
      AND ($2::UUID[] IS NULL OR player_id IN (SELECT id FROM public.players WHERE game_id = ANY($2)))
    ORDER BY player_id, kind
  `, [playerIds, gameIds])
  return rows
}

type UpsertInput = { playerId: string; kind: EffectKind; remainingTurns: number }

export async function upsert(db: QueryExecutor, { playerId, kind, remainingTurns }: UpsertInput): Promise<EffectRow> {
  const { rows } = await db.query<EffectRow>(`
    INSERT INTO public.player_effects (player_id, kind, remaining_turns)
    VALUES ($1, $2, $3)
    ON CONFLICT (player_id, kind) DO UPDATE
    SET remaining_turns = GREATEST(player_effects.remaining_turns, EXCLUDED.remaining_turns)
    RETURNING *
  `, [playerId, kind, remainingTurns])
  return rows[0]
}

type RemoveInput = { playerId: string; kinds: EffectKind[] }

export async function remove(db: QueryExecutor, { playerId, kinds }: RemoveInput): Promise<EffectRow[]> {
  const { rows } = await db.query<EffectRow>(`
    DELETE FROM public.player_effects
    WHERE player_id = $1 AND kind = ANY($2::public.effect_kind[])
    RETURNING *
  `, [playerId, kinds])
  return rows
}

type PlayerInput = { playerId: string }

export async function removeExpired(db: QueryExecutor, { playerId }: PlayerInput): Promise<EffectRow[]> {
  const { rows } = await db.query<EffectRow>(`
    DELETE FROM public.player_effects
    WHERE player_id = $1 AND remaining_turns = 0
    RETURNING *
  `, [playerId])
  return rows
}

export async function decrement(db: QueryExecutor, { playerId }: PlayerInput): Promise<EffectRow[]> {
  const { rows } = await db.query<EffectRow>(`
    UPDATE public.player_effects
    SET remaining_turns = remaining_turns - 1
    WHERE player_id = $1 AND remaining_turns > 0
    RETURNING *
  `, [playerId])
  return rows
}
