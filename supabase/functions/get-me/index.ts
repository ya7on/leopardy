import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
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
      withTelemetry(),
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
    ],
    async (_req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const grants = await rbac.listGrants(getDatabase(), { userId: userClaims.id })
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
