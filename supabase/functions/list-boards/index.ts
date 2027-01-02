import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Board, toBoard } from '../_shared/dto.ts'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as boards from '../_shared/repo/boards.ts'
import { jsonResponse } from '../_shared/response.ts'

type ListBoardsResponse = {
  boards: Board[]
}

export default {
  fetch: pipeline(
    [
      withTelemetry(),
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (): Promise<Response> => {
      const list = await boards.list(getDatabase())
      const body: ListBoardsResponse = { boards: list.map(toBoard) }
      return jsonResponse(body)
    },
  ),
}
