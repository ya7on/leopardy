import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { BadRequestError, middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as playerMovements from '../_shared/repo/player-movements.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

type GetMyPlayerResponse = {
  playerId: string
  lastRollAt: string | null
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
      withPermission('game.read'),
    ],
    async (req, { userId }): Promise<Response> => {
      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')

      const db = getDatabase()
      const player = await players.getByUserId(db, { gameId, userId })
      const movement = await playerMovements.findLastByPlayerId(db, { playerId: player.id })
      const response: GetMyPlayerResponse = {
        playerId: player.id,
        lastRollAt: movement?.created_at.toISOString() ?? null,
      }
      return jsonResponse(response)
    },
  ),
}
