import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { type InventoryItem, type Player, toInventoryItem, toPlayer } from '../_shared/dto.ts'
import { BadRequestError, ForbiddenError, middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as coinTransactions from '../_shared/repo/coin-transactions.ts'
import * as gameEvents from '../_shared/repo/game-events.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as itemEvents from '../_shared/repo/item-events.ts'
import * as items from '../_shared/repo/items.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

type BuyItemResponse = {
  player: Player
  item: InventoryItem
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
      const itemId = body?.itemId
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')
      if (!isUuid(itemId)) throw new BadRequestError('Invalid itemId')

      const result = await getDatabase().transaction<BuyItemResponse>(async tx => {
        const player = await players.getByUserIdForUpdate(tx, { userId, gameId })
        const game = await games.get(tx, { gameId: player.game_id })
        if (game.starts_at > new Date() || game.finished_at !== null) {
          throw new ForbiddenError('Game is not active')
        }

        const item = await items.get(tx, { itemId })
        if (item.price === null) throw new ForbiddenError('Item is not for sale')
        if (player.coins < item.price) throw new ForbiddenError('Insufficient coins')

        const amount = -item.price
        const updated = await players.adjustCoins(tx, { playerId: player.id, userId, amount })
        const event = await gameEvents.create(tx, { gameId: player.game_id })
        await coinTransactions.create(tx, { playerId: player.id, eventId: event.id, amount })
        const entry = await inventory.create(tx, { playerId: player.id, itemId: item.id })
        await itemEvents.create(tx, { eventId: event.id, kind: 'add', playerId: player.id, itemId: item.id })

        const purchase = { player: toPlayer(updated), item: toInventoryItem(entry) }
        await realtime.sendGame(tx, {
          gameId: player.game_id, event: 'player.updated', payload: { player: purchase.player },
        })
        await realtime.sendUser(tx, {
          userId, event: 'inventory.added', payload: { item: purchase.item },
        })
        return purchase
      })

      return jsonResponse(result)
    },
  ),
}
