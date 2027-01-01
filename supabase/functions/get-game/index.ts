import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { middlewareErrors, NotFoundError, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'

const GetGameRequest = z.object({
  gameId: z.uuid(),
})

type GetGameResponse = {
  game: Game
}

export default {
  fetch: pipeline(
    [
      withTelemetry(),
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const userId = userClaims.id
      const { gameId } = GetGameRequest.parse(await req.json().catch(() => null))

      const db = getDatabase()
      if (!await players.isParticipant(db, { gameId, userId })) throw new NotFoundError('Game not found')

      const game = await games.get(db, { gameId })
      const response: GetGameResponse = { game: toGame(game) }
      return jsonResponse(response)
    },
  ),
}
