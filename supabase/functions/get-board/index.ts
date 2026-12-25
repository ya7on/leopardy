import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Board, toBoard } from '../_shared/dto.ts'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as boards from '../_shared/repo/boards.ts'
import { jsonResponse } from '../_shared/response.ts'

const GetBoardRequest = z.object({
  boardId: z.uuid(),
})

type GetBoardResponse = {
  board: Board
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
      const { boardId } = GetBoardRequest.parse(await req.json().catch(() => null))

      const board = await boards.get(getDatabase(), { boardId })
      const response: GetBoardResponse = { board: toBoard(board) }
      return jsonResponse(response)
    },
  ),
}
