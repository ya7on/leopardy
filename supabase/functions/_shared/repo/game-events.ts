import type { QueryExecutor } from '../db.ts'

export type GameEventRow = {
  id: string
  game_id: string
  created_at: Date
}

type CreateInput = { gameId: string }

export async function create(db: QueryExecutor, { gameId }: CreateInput): Promise<GameEventRow> {
  const { rows } = await db.query<GameEventRow>(`
    INSERT INTO public.game_events (game_id)
    VALUES ($1)
    RETURNING *
  `, [gameId])
  return rows[0]
}
