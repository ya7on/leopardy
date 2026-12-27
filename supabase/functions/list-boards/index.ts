import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type BoardSummary, toBoardSummary } from '../_shared/dto.ts'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as boards from '../_shared/repo/boards.ts'
import { jsonResponse } from '../_shared/response.ts'

type ListBoardsResponse = {
  boards: BoardSummary[]
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (): Promise<Response> => {
      const list = await boards.list(getDatabase())
      const body: ListBoardsResponse = { boards: list.map(toBoardSummary) }
      return jsonResponse(body)
    },
  ),
}
