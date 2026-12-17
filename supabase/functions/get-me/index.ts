import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { errorResponse, handleError, middlewareErrors } from '../_shared/error.ts'
import { getGrants } from '../_shared/repo/rbac/get-grants.ts'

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

      const result = await getGrants(postgres)
      if (!result.ok) return handleError(result.error)

      const roles = new Set<string>()
      const permissions = new Set<string>()
      for (const { role, permission } of result.value) {
        roles.add(role)
        if (permission !== null) permissions.add(permission)
      }

      const body: GetMeResponse = {
        id: userClaims.id,
        roles: [...roles].sort(),
        permissions: [...permissions].sort(),
      }
      return Response.json(body, { headers: { 'Cache-Control': 'no-store' } })
    },
  ),
}
