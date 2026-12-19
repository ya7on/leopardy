import type { QueryExecutor } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type BoardRow = {
  id: string
  name: string
  created_at: Date
  updated_at: Date
}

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
