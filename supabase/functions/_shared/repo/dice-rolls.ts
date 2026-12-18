import { type Database, query } from '../db.ts'
import { InternalServerError } from '../error.ts'

export type DiceRoll = {
  id: string
  min: number
  max: number
  value: number
  created_at: Date
}

type CreateInput = { min: number; max: number }

export async function create(db: Database, { min, max }: CreateInput): Promise<DiceRoll> {
  const [roll] = await query<DiceRoll>(db, `
    INSERT INTO public.dice_rolls (min, max, value)
    VALUES ($1, $2, RANDOM($1::INTEGER, $2::INTEGER))
    RETURNING *
  `, [min, max])
  if (!roll) throw new InternalServerError('Roll was not created')
  return roll
}
