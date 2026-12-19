import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as games from '../_shared/repo/games.ts'
import { jsonResponse } from '../_shared/response.ts'

type ListGamesResponse = {
  id: string
  boardId: string
  name: string | null
  startsAt: Date
  finishedAt: Date | null
}[]

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
      withPermission('game.play'),
    ],
    async (_req, { userId }): Promise<Response> => {
      const list = await games.listByUserId(getDatabase(), { userId })
      const body: ListGamesResponse = list.map(game => ({
        id: game.id,
        boardId: game.board_id,
        name: game.name,
        startsAt: game.starts_at,
        finishedAt: game.finished_at,
      }))
      return jsonResponse(body)
    },
  ),
}
