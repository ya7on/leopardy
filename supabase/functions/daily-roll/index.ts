import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { transaction } from '../_shared/db.ts'
import { BadRequestError, middlewareErrors, NotFoundError, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as diceRolls from '../_shared/repo/dice-rolls.ts'
import * as playerMovements from '../_shared/repo/player-movements.ts'
import * as players from '../_shared/repo/players.ts'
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

      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')

      const result = await transaction(async db => {
        const player = await players.getByUserId(db, { userId: userClaims.id, gameId })
        if (!player) throw new NotFoundError('Player not found')

        const roll = await diceRolls.create(db, { min: 1, max: 3 })
        await playerMovements.create(db, { playerId: player.id, diceRollId: roll.id })
        const updated = await players.move(db, { playerId: player.id, steps: roll.value })

        return { value: roll.value, position: updated.position }
      })

      return Response.json(result, { headers: { 'Cache-Control': 'no-store' } })
    },
  ),
}
