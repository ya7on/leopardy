import { type Database, query } from '../../db.ts'

type AccessRow = { allowed: boolean }

export function canPlay(db: Database) {
  return query<AccessRow>(db, `
    SELECT public.has_tournament_access() AND EXISTS (
      SELECT 1 FROM private.role_permissions WHERE permission = 'game.play'
    ) AS allowed
  `)
}
