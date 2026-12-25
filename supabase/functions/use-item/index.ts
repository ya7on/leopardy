import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { BadRequestError, ForbiddenError, middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as items from '../_shared/repo/items.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

type Target =
  | { mode: 'self' }
  | { mode: 'other_player'; playerId: string }

type UseItemResponse = { id: string }

function isTarget(value: unknown): value is Target {
  if (typeof value !== 'object' || value === null || !('mode' in value)) return false
  if (value.mode === 'self') return !('playerId' in value)
  return value.mode === 'other_player' && 'playerId' in value && isUuid(value.playerId)
}

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
      withPermission('game.play'),
    ],
    async (req, { userId }): Promise<Response> => {
      const body = await req.json().catch(() => null)
      const gameId = body?.gameId
      const inventoryItemId = body?.inventoryItemId
      const target = body?.target
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')
      if (!isUuid(inventoryItemId)) throw new BadRequestError('Invalid inventoryItemId')
      if (!isTarget(target)) throw new BadRequestError('Invalid target')

      const result = await getDatabase().transaction<UseItemResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getForUpdate(tx, { userId, gameId: game.id })
        if (game.started_at === null || game.finished_at !== null) {
          throw new ForbiddenError('Game is not active')
        }

        const participants = await players.listByGameId(tx, { gameId: player.game_id })
        const current = participants[game.turn_number % participants.length]
        if (current?.id !== player.id) throw new ForbiddenError('Not your turn')

        const entry = await inventory.remove(tx, { playerId: player.id, inventoryItemId })
        const item = await items.get(tx, { itemId: entry.item_id })
        switch (item.kind) {
          case 'banana':
            if (target.mode !== 'other_player') throw new BadRequestError('Invalid target mode')
            // TODO: Add the banana effect.
            break
          case 'magnet':
            if (target.mode !== 'other_player') throw new BadRequestError('Invalid target mode')
            // TODO: Add the magnet effect.
            break
        }

        const removed = { id: entry.id }
        await realtime.sendUser(tx, { userId, event: 'inventory.removed', payload: removed })
        return removed
      })

      return jsonResponse(result)
    },
  ),
}
