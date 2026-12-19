import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type Player, toPlayer } from '../_shared/dto.ts'
import { BadRequestError, middlewareErrors, NotFoundError, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

type ListPlayersResponse = {
  players: Player[]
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

      const list = await players.listByGameId(db, { gameId })
      const response: ListPlayersResponse = { players: list.map(toPlayer) }
      return jsonResponse(response)
    },
  ),
}
