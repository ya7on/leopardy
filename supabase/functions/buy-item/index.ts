import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type InventoryItem, type Player, toInventoryItem, toPlayer } from '../_shared/dto.ts'
import { ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as items from '../_shared/repo/items.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

const BuyItemRequest = z.object({
  gameId: z.uuid(),
  itemId: z.uuid(),
})

type BuyItemResponse = {
  player: Player
  inventoryItem: InventoryItem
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
      const { gameId, itemId } = BuyItemRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<BuyItemResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getByUserIdForUpdate(tx, { userId, gameId: game.id })
        if (game.started_at === null || game.finished_at !== null || game.state.type !== 'player_turn') {
          throw new ForbiddenError('Game is not active')
        }
        if (game.state.playerId !== player.id) throw new ForbiddenError('Not your turn')

        const item = await items.get(tx, { itemId })
        if (item.price === null) throw new ForbiddenError('Item is not for sale')
        if (player.coins < item.price) throw new ForbiddenError('Insufficient coins')

        const updated = await players.update(tx, { ...player, coins: player.coins - item.price })
        const entry = await inventory.create(tx, { playerId: player.id, itemId: item.id })

        const purchase = { player: toPlayer(updated), inventoryItem: toInventoryItem(entry) }
        await realtime.sendGame(tx, {
          gameId: player.game_id, event: 'player.updated', payload: { player: purchase.player },
        })
        await realtime.sendGame(tx, {
          gameId: player.game_id, event: 'inventory.added', payload: { inventoryItem: purchase.inventoryItem },
        })
        return purchase
      })

      return jsonResponse(result)
    },
  ),
}
