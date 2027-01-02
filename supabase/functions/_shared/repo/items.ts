import type { QueryExecutor } from '../db.ts'
import { NotFoundError } from '../error.ts'

export type ItemKind = 'cursed_dice' | 'magnet' | 'penalty' | 'birthday' | 'redistribution' | 'golden_dice'
export type TargetMode = 'self' | 'other_player' | 'any_player'

export type ItemRow = {
  id: string
  kind: ItemKind
  target_mode: TargetMode
  price: number | null
  drop_weight: number | null
  created_at: Date
  updated_at: Date
}

type GetInput = { itemId: string }

export async function get(db: QueryExecutor, { itemId }: GetInput): Promise<ItemRow> {
  const { rows } = await db.query<ItemRow>(`
    SELECT *
    FROM public.items
    WHERE id = $1
  `, [itemId])
  if (!rows[0]) throw new NotFoundError('Item not found')
  return rows[0]
}

export async function list(db: QueryExecutor): Promise<ItemRow[]> {
  const { rows } = await db.query<ItemRow>(`
    SELECT *
    FROM public.items
    ORDER BY kind ASC
  `)
  return rows
}

export async function findRandomDrop(db: QueryExecutor): Promise<ItemRow | null> {
  const { rows } = await db.query<ItemRow>(`
    WITH weighted AS (
      SELECT *, SUM(drop_weight) OVER (ORDER BY kind) AS upper_bound
      FROM public.items
      WHERE drop_weight IS NOT NULL
    )
    SELECT id, kind, target_mode, price, drop_weight, created_at, updated_at
    FROM weighted
    WHERE upper_bound >= (SELECT RANDOM(1::BIGINT, MAX(upper_bound)) FROM weighted)
    ORDER BY upper_bound
    LIMIT 1
  `)
  return rows[0] ?? null
}
