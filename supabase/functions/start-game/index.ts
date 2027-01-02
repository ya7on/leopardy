import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

const StartGameRequest = z.object({
  gameId: z.uuid(),
})

type StartGameResponse = {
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
      const { gameId } = StartGameRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<StartGameResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getByUserIdForUpdate(tx, { gameId: game.id, userId })
        if (game.created_by !== player.user_id) throw new ForbiddenError('Only the creator can start the game')
        if (game.started_at !== null) throw new ForbiddenError('Game has started')

        const participants = await players.list(tx, { gameIds: [game.id] })
        if (participants.length < 2) throw new ForbiddenError('At least two players are required to start the game')

        const updated = await games.update(tx, {
          ...game,
          state: { type: 'player_turn', round: 1, playerId: participants[0].id },
          started: true,
          finished: false,
        })
        const response = { game: toGame(updated) }
        await realtime.sendGame(tx, { gameId: game.id, event: 'game.updated', payload: response })
        return response
      })

      return jsonResponse(result)
    },
  ),
}
