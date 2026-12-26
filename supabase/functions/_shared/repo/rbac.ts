import type { QueryExecutor } from '../db.ts'

export type Permission = 'board.manage' | 'item.manage'

export type Role = 'admin'

export type GrantRow = { role: Role; permission: Permission | null }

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

export async function listGrants(db: QueryExecutor, { userId }: ListGrantsInput): Promise<GrantRow[]> {
  const { rows } = await db.query<GrantRow>(`
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
    WHERE ur.user_id = $1
  `, [userId])
  return rows
}
