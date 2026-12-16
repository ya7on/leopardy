import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { type PostgresApi, withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { query } from '../_shared/db.ts'
import { errorResponse, handleError, middlewareErrors } from '../_shared/errors.ts'

type GrantRow = { role: string; permission: string | null }

type GetMeResponse = {
  id: string
  roles: string[]
  permissions: string[]
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withPostgresClient({ errors: middlewareErrors }),
    ],
    async (_req, { postgres, userClaims }): Promise<Response> => {
      if (!userClaims) return errorResponse('UNAUTHORIZED')
      return getMe(userClaims.id, postgres)
    },
  ),
}

export async function getMe(id: string, postgres: Pick<PostgresApi, 'queryRaw'>): Promise<Response> {
  const result = await query<GrantRow>(postgres, `
    SELECT ur.role, rp.permission
    FROM private.user_roles ur
    LEFT JOIN private.role_permissions rp USING (role)
  `)
  if (!result.ok) return handleError(result.error)

  const roles = new Set<string>()
  const permissions = new Set<string>()
  for (const { role, permission } of result.value) {
    roles.add(role)
    if (permission !== null) permissions.add(permission)
  }

  const body: GetMeResponse = {
    id,
    roles: [...roles].sort(),
    permissions: [...permissions].sort(),
  }
  return Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
}
