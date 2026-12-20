import type { QueryExecutor } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type TileKind = 'bonus' | 'penalty' | 'gift'

export type TileRow = {
  id: string
  board_id: string
  position: number
  kind: TileKind
  created_at: Date
  updated_at: Date
}

type FindByPositionInput = { boardId: string; position: number }

export async function findByPosition(db: QueryExecutor, { boardId, position }: FindByPositionInput): Promise<TileRow | null> {
  const { rows } = await db.query<TileRow>(`
    SELECT *
    FROM public.tiles
    WHERE board_id = $1 AND position = $2
  `, [boardId, position])
  return rows[0] ?? null
}

type GetLastByBoardIdInput = { boardId: string }

export async function getLastByBoardId(db: QueryExecutor, { boardId }: GetLastByBoardIdInput): Promise<TileRow> {
  const { rows } = await db.query<TileRow>(`
    SELECT *
    FROM public.tiles
    WHERE board_id = $1
    ORDER BY position DESC
    LIMIT 1
  `, [boardId])
  if (!rows[0]) throw new NotFoundError('Tile not found')
  return rows[0]
}

type ListByBoardIdInput = { boardId: string }

export async function listByBoardId(db: QueryExecutor, { boardId }: ListByBoardIdInput): Promise<TileRow[]> {
  const { rows } = await db.query<TileRow>(`
    SELECT *
    FROM public.tiles
    WHERE board_id = $1
    ORDER BY position ASC
  `, [boardId])
  return rows
}
