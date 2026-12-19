import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { BadRequestError, middlewareErrors, NotFoundError, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

type GetGameResponse = {
  game: Game
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()
      const userId = userClaims.id

      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')

      const db = getDatabase()
      if (!await players.isParticipant(db, { gameId, userId })) throw new NotFoundError('Game not found')

      const game = await games.get(db, { gameId })
      const response: GetGameResponse = { game: toGame(game) }
      return jsonResponse(response)
    },
  ),
}
