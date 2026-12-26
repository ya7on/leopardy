import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as games from '../_shared/repo/games.ts'
import { jsonResponse } from '../_shared/response.ts'

type ListGamesResponse = {
  games: Game[]
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (_req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const userId = userClaims.id
      const list = await games.listByUserId(getDatabase(), { userId })
      const body: ListGamesResponse = { games: list.map(toGame) }
      return jsonResponse(body)
    },
  ),
}
