import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Item, toItem } from '../_shared/dto.ts'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as items from '../_shared/repo/items.ts'
import { jsonResponse } from '../_shared/response.ts'

type ListItemsResponse = {
  items: Item[]
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
      withPermission('game.play'),
    ],
    async (): Promise<Response> => {
      const list = await items.list(getDatabase())
      const body: ListItemsResponse = { items: list.map(toItem) }
      return jsonResponse(body)
    },
  ),
}
