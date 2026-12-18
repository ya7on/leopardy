import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { errorResponse, handleError, middlewareErrors } from '../_shared/error.ts'
import { dailyRoll } from './roll.ts'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default {
  fetch: pipeline(
    [withSupabase({ auth: 'user', errors: middlewareErrors })],
    async (req, { userClaims }): Promise<Response> => {
      if (!userClaims) return errorResponse('UNAUTHORIZED')
      if (req.method !== 'POST') return errorResponse('METHOD_NOT_ALLOWED')

      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (typeof gameId !== 'string' || !uuid.test(gameId)) return errorResponse('INVALID_GAME_ID')

      const result = await dailyRoll(userClaims.id, gameId)
      if (!result.ok) {
        const { error } = result
        if ('code' in error && error.code === '23505' &&
          'constraint' in error && error.constraint === 'unique_daily_movement') {
          return errorResponse('ALREADY_ROLLED')
        }
        return handleError(error)
      }

      const roll = result.value
      if (!roll) return errorResponse('PLAYER_NOT_FOUND')
      return Response.json(roll, { headers: { 'Cache-Control': 'no-store' } })
    },
  ),
}
