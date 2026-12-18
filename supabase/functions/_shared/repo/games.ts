import type { Database } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type Game = {
  id: string
  name: string | null
  starts_at: Date
  finished_at: Date | null
  created_at: Date
  updated_at: Date
  is_active: boolean
}

type GetInput = { gameId: string }

export async function get(db: Database, { gameId }: GetInput): Promise<Game> {
  const { rows } = await db.query<Game>(`
    SELECT *, (starts_at <= NOW() AND finished_at IS NULL) AS is_active
    FROM public.games
    WHERE id = $1
    FOR SHARE
  `, [gameId])
  if (!rows[0]) throw new NotFoundError('Game not found')
  return rows[0]
}
