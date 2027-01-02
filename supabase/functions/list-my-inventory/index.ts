import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type InventoryItem, toInventoryItem } from '../_shared/dto.ts'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'

const ListMyInventoryRequest = z.object({
  gameId: z.uuid(),
})

type ListMyInventoryResponse = {
  inventory: InventoryItem[]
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
      const { gameId } = ListMyInventoryRequest.parse(await req.json().catch(() => null))

      const db = getDatabase()
      const player = await players.getByUserId(db, { gameId, userId })
      const entries = await inventory.list(db, { playerIds: [player.id] })
      const response: ListMyInventoryResponse = { inventory: entries.map(toInventoryItem) }
      return jsonResponse(response)
    },
  ),
}
