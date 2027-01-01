import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame, toPlayer } from '../_shared/dto.ts'
import { ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

const JoinGameRequest = z.discriminatedUnion('kind', [
  z.strictObject({
    kind: z.literal('code'),
    code: z.string().trim().regex(/^[A-HJ-NP-Z2-9]{6}$/i).toUpperCase(),
  }),
])

type JoinGameResponse = {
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
      const input = JoinGameRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<JoinGameResponse>(async tx => {
        let game: games.GameRow
        switch (input.kind) {
          case 'code':
            game = await games.getByJoinCodeForUpdate(tx, { joinCode: input.code })
            break
        }

        if (game.started_at !== null) throw new ForbiddenError('Game has started')

        if (!await players.isParticipant(tx, { gameId: game.id, userId })) {
          const player = await players.create(tx, { gameId: game.id, userId })
          await realtime.sendGame(tx, {
            gameId: game.id, event: 'player.created', payload: { player: toPlayer(player) },
          })
        }
        return { game: toGame(game) }
      })

      return jsonResponse(result)
    },
  ),
}
