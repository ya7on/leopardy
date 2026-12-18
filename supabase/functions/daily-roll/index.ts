import 'npm:pg@8.23.1'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { withPostgresClient } from 'npm:@supabase/server@1.10.0/middleware/postgres'
import { withPostgresAdminClient } from 'npm:@supabase/server@1.10.0/middleware/postgres-admin'
import { errorResponse, handleError, middlewareErrors } from '../_shared/error.ts'
import { dailyRoll } from '../_shared/repo/games/daily-roll.ts'
import { canPlay } from '../_shared/repo/rbac/can-play.ts'

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withPostgresClient({ errors: middlewareErrors }),
      withPostgresAdminClient({ errors: middlewareErrors }),
    ],
    async (req, { postgres, postgresAdmin, userClaims }): Promise<Response> => {
      if (!userClaims) return errorResponse('UNAUTHORIZED')
      if (req.method !== 'POST') return errorResponse('METHOD_NOT_ALLOWED')

      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (typeof gameId !== 'string' || !uuid.test(gameId)) return errorResponse('INVALID_GAME_ID')

      const access = await canPlay(postgres)
      if (!access.ok) return handleError(access.error)
      if (!access.value[0]?.allowed) return errorResponse('FORBIDDEN')

      const result = await dailyRoll(postgresAdmin, userClaims.id, gameId)
      if (!result.ok) {
        const { error } = result
        if ('code' in error && error.code === '23505' &&
          'constraint' in error && error.constraint === 'unique_daily_movement') {
          return errorResponse('ALREADY_ROLLED')
        }
        return handleError(error)
      }

      const roll = result.value[0]
      if (!roll) return errorResponse('PLAYER_NOT_FOUND')
      return Response.json(roll, { headers: { 'Cache-Control': 'no-store' } })
    },
  ),
}
