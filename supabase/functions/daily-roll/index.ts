import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { transaction } from '../_shared/db.ts'
import { errorResponse, handleError, middlewareErrors } from '../_shared/error.ts'
import { create as createDiceRoll } from '../_shared/repo/dice-rolls/create.ts'
import { create as createMovement } from '../_shared/repo/player-movements/create.ts'
import { getByUserId } from '../_shared/repo/players/get-by-user-id.ts'
import { move } from '../_shared/repo/players/move.ts'
import { Err, Ok } from '../_shared/result.ts'
import { withMethod } from '../_shared/with-method.ts'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
type DailyRoll = { value: number; position: number }

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withMethod('POST'),
    ],
    async (req, { userClaims }): Promise<Response> => {
      if (!userClaims) return errorResponse('UNAUTHORIZED')

      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (typeof gameId !== 'string' || !uuid.test(gameId)) return errorResponse('BAD_REQUEST')

      const result = await transaction<DailyRoll | null>(async db => {
        const players = await getByUserId(db, { userId: userClaims.id, gameId })
        if (!players.ok) return players
        const [player] = players.value
        if (!player) return Ok(null)

        const rolls = await createDiceRoll(db, { min: 1, max: 3 })
        if (!rolls.ok) return rolls
        const [roll] = rolls.value
        if (!roll) return Err(new Error('Roll was not created'))

        const movement = await createMovement(db, { playerId: player.id, diceRollId: roll.id })
        if (!movement.ok) return movement
        if (!movement.value.length) return Err(new Error('Movement was not created'))

        const updated = await move(db, { playerId: player.id, steps: roll.value })
        if (!updated.ok) return updated
        const [row] = updated.value
        if (!row) return Err(new Error('Player was not updated'))

        return Ok({ value: roll.value, position: row.position })
      })
      if (!result.ok) return handleError(result.error)

      const roll = result.value
      if (!roll) return errorResponse('NOT_FOUND')
      return Response.json(roll, { headers: { 'Cache-Control': 'no-store' } })
    },
  ),
}
