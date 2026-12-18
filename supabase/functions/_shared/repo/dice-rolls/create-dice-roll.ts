import { type Database, query } from '../../db.ts'

type DiceRollRow = { id: string; value: number }

export function createDiceRoll(db: Database) {
  return query<DiceRollRow>(db, `
    INSERT INTO public.dice_rolls (value)
    VALUES (1 + FLOOR(random() * 6)::INTEGER)
    RETURNING id, value
  `)
}
