import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { type Query, withDatabase } from '../_shared/db.ts'
import { errorResponse, middlewareErrors } from '../_shared/errors.ts'

type GrantRow = { role: string; permission: string | null }

type GetMeResponse = {
  id: string
  roles: string[]
  permissions: string[]
}

async function loadGrants(query: Query) {
  const rows = await query<GrantRow>(`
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

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withPostgresClient({ errors: middlewareErrors }),
    ],
    async (_req, { postgres, userClaims }): Promise<Response> => {
      if (!userClaims) return errorResponse('UNAUTHORIZED')

      return withDatabase(postgres, async query => {
        const { roles, permissions } = await loadGrants(query)
        const body: GetMeResponse = { id: userClaims.id, roles, permissions }
        return Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
      })
    },
  ),
}
