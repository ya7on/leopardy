import type { QueryExecutor } from '../db.ts'

export type DiceRollRow = {
  id: string
  min: number
  max: number
  value: number
  created_at: Date
}

type CreateInput = { min: number; max: number }

export async function create(db: QueryExecutor, { min, max }: CreateInput): Promise<DiceRollRow> {
  const { rows } = await db.query<DiceRollRow>(`
    INSERT INTO public.dice_rolls (min, max, value)
    VALUES ($1, $2, RANDOM($1::INTEGER, $2::INTEGER))
    RETURNING *
  `, [min, max])
  return rows[0]
}
