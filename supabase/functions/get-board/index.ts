import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Board, type Tile, toBoard, toTile } from '../_shared/dto.ts'
import { BadRequestError, middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as boards from '../_shared/repo/boards.ts'
import * as tiles from '../_shared/repo/tiles.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

type GetBoardResponse = {
  board: Board
  tiles: Tile[]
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
      const body = await req.json().catch(() => null)
      const boardId = body?.boardId
      if (!isUuid(boardId)) throw new BadRequestError('Invalid boardId')

      const db = getDatabase()
      const board = await boards.get(db, { boardId })
      const list = await tiles.listByBoardId(db, { boardId })
      const response: GetBoardResponse = { board: toBoard(board), tiles: list.map(toTile) }
      return jsonResponse(response)
    },
  ),
}
