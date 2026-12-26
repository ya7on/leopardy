import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import type { SupabaseContext } from 'npm:@supabase/server@1.10.0'
import { UnauthorizedError } from '../error.ts'

export const withUserId = defineMiddleware({
  key: 'userId',
  run: () => async (_req, { userClaims }: Pick<SupabaseContext, 'userClaims'>) => {
    if (!userClaims) throw new UnauthorizedError()
    return { userId: userClaims.id }
  },
})
