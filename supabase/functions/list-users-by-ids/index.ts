import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { toUser, type User } from '../_shared/dto.ts'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as users from '../_shared/repo/users.ts'
import { jsonResponse } from '../_shared/response.ts'

const ListUsersByIdsRequest = z.object({
  userIds: z.array(z.uuid()).max(100),
})

type ListUsersByIdsResponse = {
  users: User[]
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
      withPermission('game.play'),
    ],
    async (req): Promise<Response> => {
      const { userIds } = ListUsersByIdsRequest.parse(await req.json().catch(() => null))
      if (userIds.length === 0) return jsonResponse({ users: [] })

      const list = await users.listByIds(getDatabase(), { userIds })
      const response: ListUsersByIdsResponse = { users: list.map(toUser) }
      return jsonResponse(response)
    },
  ),
}
