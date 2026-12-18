import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import * as rbac from '../_shared/repo/rbac.ts'

type GetMeResponse = {
  id: string
  roles: string[]
  permissions: string[]
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withPostgresClient({ errors: middlewareErrors }),
    ],
    async (_req, { postgres, userClaims, errorResponse }): Promise<Response> => {
      if (!userClaims) return errorResponse('UNAUTHORIZED')

      const grants = await rbac.getGrants(postgres)
      const roles = new Set<string>()
      const permissions = new Set<string>()
      for (const { role, permission } of grants) {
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
