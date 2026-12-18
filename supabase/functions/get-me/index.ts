import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { connect } from '../_shared/db.ts'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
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
    ],
    async (_req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const db = await connect()
      const grants = await rbac.listGrants(db, { userId: userClaims.id }).finally(() => db.release())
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
