import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { toPlayer } from '../_shared/dto.ts'
import { BadRequestError, ForbiddenError, middlewareErrors, NotFoundError, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as items from '../_shared/repo/items.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

const MAGNET_COINS = 5

const UseItemRequest = z.object({
  gameId: z.uuid(),
  inventoryItemId: z.uuid(),
  target: z.discriminatedUnion('mode', [
    z.strictObject({ mode: z.literal('self') }),
    z.strictObject({ mode: z.literal('other_player'), playerId: z.uuid() }),
  ]),
})

type UseItemResponse = { inventoryItemId: string }

export default {
  fetch: pipeline(
    [
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const userId = userClaims.id
      const { gameId, inventoryItemId, target } = UseItemRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<UseItemResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getForUpdate(tx, { userId, gameId: game.id })
        if (game.started_at === null || game.finished_at !== null) {
          throw new ForbiddenError('Game is not active')
        }

        const participants = await players.list(tx, { gameIds: [player.game_id] })
        const current = participants[game.turn_number % participants.length]
        if (current?.id !== player.id) throw new ForbiddenError('Not your turn')

        const entry = await inventory.remove(tx, { playerId: player.id, inventoryItemId })
        const item = await items.get(tx, { itemId: entry.item_id })
        await realtime.sendGame(tx, {
          gameId: player.game_id,
          event: 'inventory.removed',
          payload: { inventoryItemId: entry.id, playerId: entry.player_id },
        })

        switch (item.kind) {
          case 'banana':
            if (target.mode !== 'other_player') throw new BadRequestError('Invalid target mode')
            // TODO: Add the banana effect.
            break
          case 'magnet': {
            if (target.mode !== 'other_player') throw new BadRequestError('Invalid target mode')
            const participant = participants.find(p => p.id === target.playerId)
            if (!participant) throw new NotFoundError('Player not found')
            if (participant.id === player.id) throw new BadRequestError('Invalid target player')

            const targetPlayer = await players.getForUpdate(tx, { userId: participant.user_id, gameId: game.id })
            const amount = Math.min(MAGNET_COINS, targetPlayer.coins)
            if (amount === 0) break

            const updatedTarget = await players.update(tx, { ...targetPlayer, coins: targetPlayer.coins - amount })
            await realtime.sendGame(tx, {
              gameId: player.game_id, event: 'player.updated', payload: { player: toPlayer(updatedTarget) },
            })
            const updated = await players.update(tx, { ...player, coins: player.coins + amount })
            await realtime.sendGame(tx, {
              gameId: player.game_id, event: 'player.updated', payload: { player: toPlayer(updated) },
            })
            break
          }
        }
        return { inventoryItemId: entry.id }
      })

      return jsonResponse(result)
    },
  ),
}
