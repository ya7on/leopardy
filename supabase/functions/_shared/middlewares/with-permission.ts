import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import type { SupabaseContext } from 'npm:@supabase/server@1.10.0'
import { connect } from '../db.ts'
import { ForbiddenError, UnauthorizedError } from '../error.ts'
import * as rbac from '../repo/rbac.ts'

export const withPermission = defineMiddleware<'userId', rbac.Permission, Pick<SupabaseContext, 'userClaims'>, string>({
  key: 'userId',
  run: permission => async (_req, { userClaims }) => {
    if (!userClaims) throw new UnauthorizedError()

    const userId = userClaims.id
    const db = await connect()
    try {
      if (!await rbac.hasPermission(db, { userId, permission })) throw new ForbiddenError()
      return { userId }
    } finally {
      db.release()
    }
  },
})
