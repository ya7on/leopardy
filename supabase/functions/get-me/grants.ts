import type { PostgresApi } from 'npm:@supabase/server@1.10.0/middleware/postgres'

type GrantRow = { role: string; permission: string | null }

export async function loadGrants(postgres: PostgresApi) {
  const rows: GrantRow[] = await postgres.query`
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
  `

  const roles = new Set<string>()
  const permissions = new Set<string>()
  for (const { role, permission } of rows) {
    roles.add(role)
    if (permission !== null) permissions.add(permission)
  }

  return { roles: [...roles].sort(), permissions: [...permissions].sort() }
}
