import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { type PostgresApi, withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { errorResponse, middlewareErrors } from '../_shared/errors.ts'
import { withErrorHandling } from '../_shared/handler.ts'

type GrantRow = { role: string; permission: string | null }

type GetMeResponse = {
  id: string
  roles: string[]
  permissions: string[]
}

async function loadGrants(postgres: PostgresApi) {
  const rows = await postgres.queryRaw<GrantRow>(`
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
  `)

  const roles = new Set<string>()
  const permissions = new Set<string>()
  for (const { role, permission } of rows) {
    roles.add(role)
    if (permission !== null) permissions.add(permission)
  }

  return { roles: [...roles].sort(), permissions: [...permissions].sort() }
}

const getMe = pipeline(
  [
    withSupabase({ auth: 'user', errors: middlewareErrors }),
    withPostgresClient({ errors: middlewareErrors }),
  ],
  async (_req, { postgres, userClaims }): Promise<Response> => {
    if (!userClaims) return errorResponse('UNAUTHORIZED')

    const { roles, permissions } = await loadGrants(postgres)
    const body: GetMeResponse = { id: userClaims.id, roles, permissions }
    return Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
  },
)

export default { fetch: withErrorHandling(getMe) }
