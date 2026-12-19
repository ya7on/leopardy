import type { QueryExecutor } from '../db.ts'

export type GameEvent = {
  id: string
  game_id: string
  player_id: string
  created_at: Date
}

type CreateInput = { gameId: string; playerId: string }

export async function create(db: QueryExecutor, { gameId, playerId }: CreateInput): Promise<GameEvent> {
  const { rows } = await db.query<GameEvent>(`
    INSERT INTO public.game_events (game_id, player_id)
    VALUES ($1, $2)
    RETURNING *
  `, [gameId, playerId])
  return rows[0]
}
