import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'

type ListGamesResponse = {
  games: Game[]
}

export default {
  fetch: pipeline(
    [
      withTelemetry(),
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (_req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const db = getDatabase()
      const memberships = await players.list(db, { userIds: [userClaims.id] })
      const gameIds = memberships.map(player => player.game_id)
      const list = await games.list(db, { ids: gameIds })
      const body: ListGamesResponse = { games: list.map(toGame) }
      return jsonResponse(body)
    },
  ),
}
