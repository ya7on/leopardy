import type { Database } from '../db.ts'

export type Grant = { role: string; permission: string | null }

export function listGrants(db: Database): Promise<Grant[]> {
  return db.queryRaw<Grant>(`
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
  `)
}
