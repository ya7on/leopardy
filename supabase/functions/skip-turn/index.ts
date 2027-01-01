import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import type { Game } from '../_shared/dto.ts'
import { ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as turns from '../_shared/ops/turns.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'

const SkipTurnRequest = z.object({
  gameId: z.uuid(),
  round: z.int().positive(),
  playerId: z.uuid(),
})

type SkipTurnResponse = {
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
      const { gameId, round, playerId } = SkipTurnRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<SkipTurnResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getByUserIdForUpdate(tx, { gameId: game.id, userId })
        if (game.created_by !== player.user_id) throw new ForbiddenError('Only the creator can skip a turn')
        if (game.started_at === null || game.finished_at !== null || game.state.type !== 'player_turn') {
          throw new ForbiddenError('Game is not active')
        }
        if (game.state.round !== round || game.state.playerId !== playerId) {
          throw new ForbiddenError('Incorrect turn')
        }

        return { game: await turns.advance(tx, { game }) }
      })

      return jsonResponse(result)
    },
  ),
}
