import type { QueryExecutor } from '../db.ts'

export type RandomDrop = { id: string }

export async function findRandomDrop(db: QueryExecutor): Promise<RandomDrop | null> {
  const { rows } = await db.query<RandomDrop>(`
    WITH weighted AS (
      SELECT id, SUM(drop_weight) OVER (ORDER BY kind) AS upper_bound
      FROM public.items
      WHERE drop_weight IS NOT NULL
    )
    SELECT id
    FROM weighted
    WHERE upper_bound >= (SELECT RANDOM(1::BIGINT, MAX(upper_bound)) FROM weighted)
    ORDER BY upper_bound
    LIMIT 1
  `)
  return rows[0] ?? null
}
