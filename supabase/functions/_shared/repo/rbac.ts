import type { Database as Schema } from '../database.private.types.ts'
import type { QueryExecutor } from '../db.ts'

export type Permission = Schema['private']['Enums']['app_permission']
export type Role = Schema['private']['Enums']['app_role']
export type Grant = { role: Role; permission: Permission | null }

type HasPermissionInput = { userId: string; permission: Permission }

export async function hasPermission(db: QueryExecutor, { userId, permission }: HasPermissionInput): Promise<boolean> {
  const { rows } = await db.query<{ allowed: boolean }>(`
    SELECT EXISTS (
      SELECT 1
      FROM private.user_roles ur
      JOIN private.role_permissions rp USING (role)
      WHERE ur.user_id = $1 AND rp.permission = $2
    ) AS allowed
  `, [userId, permission])
  return rows[0].allowed
}

type ListGrantsInput = { userId: string }

export async function listGrants(db: QueryExecutor, { userId }: ListGrantsInput): Promise<Grant[]> {
  const { rows } = await db.query<Grant>(`
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
    WHERE ur.user_id = $1
  `, [userId])
  return rows
}
