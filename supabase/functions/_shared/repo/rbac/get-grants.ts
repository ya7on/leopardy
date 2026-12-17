import { type Database, query } from '../../db.ts'

type GrantRow = { role: string; permission: string | null }

export function getGrants(db: Database) {
  return query<GrantRow>(db, `
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
  `)
}
