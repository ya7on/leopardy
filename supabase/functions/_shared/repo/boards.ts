import type { QueryExecutor } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type TileKind = 'bonus' | 'penalty' | 'gift'

export type Tile = {
  kind: TileKind
}

export type Vector3 = [number, number, number]

export type CurvePoint = {
  position: Vector3
  in: Vector3
  out: Vector3
}

export type BoardRow = {
  id: string
  name: string
  tiles: Tile[]
  curve: CurvePoint[]
  created_at: Date
  updated_at: Date
}

export type BoardSummaryRow = Pick<BoardRow, 'id' | 'name'>

type GetInput = { boardId: string }

export async function get(db: QueryExecutor, { boardId }: GetInput): Promise<BoardRow> {
  const { rows } = await db.query<BoardRow>(`
    SELECT *
    FROM public.boards
    WHERE id = $1
  `, [boardId])
  if (!rows[0]) throw new NotFoundError('Board not found')
  return rows[0]
}

export async function list(db: QueryExecutor): Promise<BoardSummaryRow[]> {
  const { rows } = await db.query<BoardSummaryRow>(`
    SELECT id, name
    FROM public.boards
    ORDER BY name ASC, id ASC
  `)
  return rows
}
