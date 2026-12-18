import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import type { SupabaseContext } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../db.ts'
import { ForbiddenError, UnauthorizedError } from '../error.ts'
import * as rbac from '../repo/rbac.ts'

export const withPermission = defineMiddleware({
  key: 'userId',
  run: (permission: rbac.Permission) => async (_req, { userClaims }: Pick<SupabaseContext, 'userClaims'>) => {
    if (!userClaims) throw new UnauthorizedError()

    const userId = userClaims.id
    if (!await rbac.hasPermission(getDatabase(), { userId, permission })) throw new ForbiddenError()
    return { userId }
  },
})
