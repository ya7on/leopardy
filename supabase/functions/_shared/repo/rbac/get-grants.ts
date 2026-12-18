import { type Database, query } from '../../db.ts'
import type { Grant } from './models.ts'

export function getGrants(db: Database) {
  return query<Grant>(db, `
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
  `)
}
