import { type Database, query } from '../../db.ts'

type RollRow = { value: number; position: number }

export function dailyRoll(db: Database, userId: string, gameId: string) {
  // The admin connection bypasses RLS. Scope the entire statement to the verified caller.
  return query<RollRow>(db, `
    WITH player AS (
      SELECT p.id
      FROM public.players AS p
      JOIN public.games AS g ON g.id = p.game_id
      WHERE p.user_id = $1 AND p.game_id = $2
        AND g.starts_at <= NOW() AND g.finished_at IS NULL
      FOR UPDATE OF p FOR SHARE OF g
    ), roll AS (
      INSERT INTO public.dice_rolls (value)
      SELECT 1 + FLOOR(random() * 6)::INTEGER FROM player
      RETURNING id, value
    ), movement AS (
      INSERT INTO public.player_movements (player_id, dice_roll_id)
      SELECT player.id, roll.id FROM player CROSS JOIN roll
      RETURNING player_id, dice_roll_id
    )
    UPDATE public.players AS p
    SET position = p.position + roll.value, updated_at = NOW()
    FROM movement JOIN roll ON roll.id = movement.dice_roll_id
    WHERE p.id = movement.player_id
    RETURNING roll.value, p.position
  `, [userId, gameId])
}
