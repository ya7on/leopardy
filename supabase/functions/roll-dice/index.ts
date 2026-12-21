import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { getDatabase } from '../_shared/db.ts'
import { toGame, toInventoryItem, toPlayer, toPlayerPrivate } from '../_shared/dto.ts'
import { BadRequestError, ForbiddenError, middlewareErrors } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withPermission } from '../_shared/middlewares/with-permission.ts'
import * as coinTransactions from '../_shared/repo/coin-transactions.ts'
import * as diceRolls from '../_shared/repo/dice-rolls.ts'
import * as gameEvents from '../_shared/repo/game-events.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as itemEvents from '../_shared/repo/item-events.ts'
import * as items from '../_shared/repo/items.ts'
import * as playerMovements from '../_shared/repo/player-movements.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import * as tiles from '../_shared/repo/tiles.ts'
import { jsonResponse } from '../_shared/response.ts'
import { isUuid } from '../_shared/utils/uuid.ts'

const MIN_ROLL = 1
const MAX_ROLL = 3
const BONUS_COINS = 5
const PENALTY_COINS = 5

type RollDiceResponse = {
  value: number
  position: number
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
      if (!isUuid(gameId)) throw new BadRequestError('Invalid gameId')

      const result = await getDatabase().transaction<RollDiceResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getByUserId(tx, { userId, gameId: game.id })
        if (new Date(game.starts_at) > new Date() || game.finished_at !== null) {
          throw new ForbiddenError('Game is not active')
        }

        const participants = await players.listByGameId(tx, { gameId: player.game_id })
        const current = participants[game.turn_number % participants.length]
        if (current?.id !== player.id) throw new ForbiddenError('Not your turn')

        const roll = await diceRolls.create(tx, { min: MIN_ROLL, max: MAX_ROLL })
        const event = await gameEvents.create(tx, { gameId: player.game_id })
        const movement = await playerMovements.create(tx, {
          playerId: player.id, diceRollId: roll.id, eventId: event.id,
        })
        const lastTile = await tiles.getLastByBoardId(tx, { boardId: game.board_id })
        const finish = lastTile.position + 1
        const steps = Math.min(roll.value, finish - player.position)
        let updated = await players.movePosition(tx, { playerId: player.id, userId, steps })
        const finished = updated.position === finish
        const tile = finished ? null : await tiles.findByPosition(tx, { boardId: game.board_id, position: updated.position })

        switch (tile?.kind) {
          case 'bonus': {
            updated = await players.adjustCoins(tx, { playerId: updated.id, userId, amount: BONUS_COINS })
            await coinTransactions.create(tx, { playerId: updated.id, eventId: event.id, amount: BONUS_COINS })
            break
          }
          case 'penalty': {
            const amount = -Math.min(PENALTY_COINS, updated.coins)
            updated = await players.adjustCoins(tx, { playerId: updated.id, userId, amount })
            await coinTransactions.create(tx, { playerId: updated.id, eventId: event.id, amount })
            break
          }
          case 'gift': {
            const item = await items.findRandomDrop(tx)
            if (!item) break

            const entry = await inventory.create(tx, { playerId: updated.id, itemId: item.id })
            await itemEvents.create(tx, { eventId: event.id, kind: 'add', playerId: updated.id, itemId: item.id })
            await realtime.sendUser(tx, {
              userId,
              event: 'inventory.added',
              payload: { item: toInventoryItem(entry) },
            })
            break
          }
        }

        await realtime.sendGame(tx, {
          gameId: player.game_id,
          event: 'player.updated',
          payload: { player: toPlayer(updated) },
        })
        await realtime.sendUser(tx, {
          userId,
          event: 'player-private.updated',
          payload: { playerPrivate: toPlayerPrivate(player, movement) },
        })

        const updatedGame = await games.update(tx, {
          ...game,
          turn_number: game.turn_number + 1,
          finished_at: finished ? new Date().toISOString() : null,
        })
        await realtime.sendGame(tx, {
          gameId: player.game_id,
          event: 'game.updated',
          payload: { game: toGame(updatedGame) },
        })

        return { value: roll.value, position: updated.position }
      })

      return jsonResponse(result)
    },
  ),
}
