import { type Database, query } from '../../db.ts'
import type { DiceRoll } from './models.ts'

type CreateInput = { min: number; max: number }

export function create(db: Database, { min, max }: CreateInput) {
  return query<DiceRoll>(db, `
    INSERT INTO public.dice_rolls (min, max, value)
    VALUES ($1, $2, RANDOM($1::INTEGER, $2::INTEGER))
    RETURNING *
  `, [min, max])
}
