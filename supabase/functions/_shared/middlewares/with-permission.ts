import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import type { SupabaseContext } from 'npm:@supabase/server@1.10.0'
import type { Database } from '../db.ts'
import { ForbiddenError, UnauthorizedError } from '../error.ts'
import * as rbac from '../repo/rbac.ts'

type PermissionContext = Pick<SupabaseContext, 'userClaims'> & { db: Database }

export const withPermission = defineMiddleware({
  key: 'userId',
  run: (permission: rbac.Permission) => async (_req, { db, userClaims }: PermissionContext) => {
    if (!userClaims) throw new UnauthorizedError()

    const userId = userClaims.id
    if (!await rbac.hasPermission(db, { userId, permission })) throw new ForbiddenError()
    return { userId }
  },
})
