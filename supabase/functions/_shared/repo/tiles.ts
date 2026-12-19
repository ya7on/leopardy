import type { QueryExecutor } from '../db.ts'

export type TileKind = 'bonus' | 'penalty' | 'gift'

export type Tile = {
  id: string
  board_id: string
  position: number
  kind: TileKind
  created_at: Date
  updated_at: Date
}

type FindByPositionInput = { boardId: string; position: number }

export async function findByPosition(db: QueryExecutor, { boardId, position }: FindByPositionInput): Promise<Tile | null> {
  const { rows } = await db.query<Tile>(`
    SELECT *
    FROM public.tiles
    WHERE board_id = $1 AND position = $2
  `, [boardId, position])
  return rows[0] ?? null
}
