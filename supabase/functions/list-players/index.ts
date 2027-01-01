import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Player, toPlayer } from '../_shared/dto.ts'
import { middlewareErrors, NotFoundError, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'

const ListPlayersRequest = z.object({
  gameId: z.uuid(),
})

type ListPlayersResponse = {
  players: Player[]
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
      const { gameId } = ListPlayersRequest.parse(await req.json().catch(() => null))

      const db = getDatabase()
      if (!await players.isParticipant(db, { gameId, userId })) throw new NotFoundError('Game not found')

      const list = await players.list(db, { gameIds: [gameId] })
      const response: ListPlayersResponse = { players: list.map(toPlayer) }
      return jsonResponse(response)
    },
  ),
}
