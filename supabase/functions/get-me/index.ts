import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withDatabase } from '../_shared/middlewares/with-database.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import * as rbac from '../_shared/repo/rbac.ts'
import { jsonResponse } from '../_shared/response.ts'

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
      withDatabase(),
    ],
    async (_req, { db, userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const grants = await rbac.listGrants(db, { userId: userClaims.id })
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
      return jsonResponse(body)
    },
  ),
}
