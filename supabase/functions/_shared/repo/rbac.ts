import type { Database } from '../db.ts'

export type Grant = { role: string; permission: string | null }

type ListGrantsInput = { userId: string }

export async function listGrants(db: Database, { userId }: ListGrantsInput): Promise<Grant[]> {
  const { rows } = await db.query<Grant>(`
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
    WHERE ur.user_id = $1
  `, [userId])
  return rows
}
