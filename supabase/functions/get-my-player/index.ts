import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { toPlayerPrivate } from '../_shared/dto.ts'
import { BadRequestError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as playerMovements from '../_shared/repo/player-movements.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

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
      const player = await players.getByUserId(db, { gameId, userId })
      const movement = await playerMovements.findLastByPlayerId(db, { playerId: player.id })
      return jsonResponse(toPlayerPrivate(player, movement))
    },
  ),
}
