import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { transaction } from '../_shared/db.ts'
import { BadRequestError, ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as diceRolls from '../_shared/repo/dice-rolls.ts'
import * as games from '../_shared/repo/games.ts'
import * as playerMovements from '../_shared/repo/player-movements.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

const MIN_ROLL = 1
const MAX_ROLL = 3

type DailyRollResponse = {
  value: number
  position: number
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

      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')

      const userId = userClaims.id
      const result = await transaction<DailyRollResponse>(async db => {
        const game = await games.get(db, { gameId })
        const player = await players.getByUserId(db, { userId, gameId: game.id })
        if (game.starts_at > new Date() || game.finished_at !== null) {
          throw new ForbiddenError('Game is not active')
        }

        const roll = await diceRolls.create(db, { min: MIN_ROLL, max: MAX_ROLL })
        await playerMovements.create(db, { playerId: player.id, diceRollId: roll.id })
        const updated = await players.move(db, { playerId: player.id, userId, steps: roll.value })

        return { value: roll.value, position: updated.position }
      })

      return jsonResponse(result)
    },
  ),
}
