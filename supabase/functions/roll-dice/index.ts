import { randomInt } from 'node:crypto'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { toEffect, toGame, toInventoryItem, toPlayer } from '../_shared/dto.ts'
import { ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as turns from '../_shared/ops/turns.ts'
import * as boards from '../_shared/repo/boards.ts'
import * as effects from '../_shared/repo/effects.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as items from '../_shared/repo/items.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

const MIN_ROLL = 1
const MAX_ROLL = 6
const CURSED_MAX_ROLL = 3
const GOLDEN_MIN_ROLL = 4
const BONUS_COINS = 5
const PENALTY_COINS = 5

const RollDiceRequest = z.object({
  gameId: z.uuid(),
})

type RollDiceResponse = {
  value: number
  position: number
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
      const { gameId } = RollDiceRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<RollDiceResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getByUserIdForUpdate(tx, { userId, gameId: game.id })
        if (game.started_at === null || game.finished_at !== null || game.state.type !== 'player_turn') {
          throw new ForbiddenError('Game is not active')
        }
        if (game.state.playerId !== player.id) throw new ForbiddenError('Not your turn')

        const playerEffects = await effects.list(tx, { playerIds: [player.id], activeInRound: game.state.round })
        const dice = playerEffects.find(effect => effect.kind === 'cursed_dice' || effect.kind === 'golden_dice')
        const minRoll = dice?.kind === 'golden_dice' ? GOLDEN_MIN_ROLL : MIN_ROLL
        const maxRoll = dice?.kind === 'cursed_dice' ? CURSED_MAX_ROLL : MAX_ROLL
        const value = randomInt(minRoll, maxRoll + 1)
        const board = await boards.get(tx, { boardId: game.board_id })
        const finish = board.tiles.length + 1
        const moved = { ...player, position: Math.min(player.position + value, finish) }
        const finished = moved.position === finish
        await realtime.sendGame(tx, {
          gameId: game.id, event: 'player.updated', payload: { player: toPlayer(moved) },
        })

        const tile = finished ? null : board.tiles[moved.position - 1]
        switch (tile?.kind) {
          case 'portal': {
            const destination = tile.destination + 1
            if (destination === moved.position) break

            moved.position = destination
            await realtime.sendGame(tx, {
              gameId: game.id, event: 'player.updated', payload: { player: toPlayer(moved) },
            })
            break
          }
          case 'bonus': {
            moved.coins += BONUS_COINS
            await realtime.sendGame(tx, {
              gameId: game.id, event: 'player.updated', payload: { player: toPlayer(moved) },
            })
            break
          }
          case 'penalty': {
            if (moved.coins === 0) break

            moved.coins = Math.max(0, moved.coins - PENALTY_COINS)
            await realtime.sendGame(tx, {
              gameId: game.id, event: 'player.updated', payload: { player: toPlayer(moved) },
            })
            break
          }
          case 'gift': {
            const item = await items.findRandomDrop(tx)
            if (!item) break

            const entry = await inventory.create(tx, { playerId: player.id, itemId: item.id })
            await realtime.sendGame(tx, {
              gameId: game.id,
              event: 'inventory.added',
              payload: { inventoryItem: toInventoryItem(entry) },
            })
            break
          }
          case 'curse': {
            const participants = await players.list(tx, { gameIds: [game.id] })
            const current = participants.findIndex(p => p.id === player.id)
            for (const [index, participant] of participants.entries()) {
              const targetRound = index > current ? game.state.round : game.state.round + 1
              const removed = await effects.remove(tx, { playerId: participant.id, kind: 'golden_dice' })
              if (removed) {
                await realtime.sendGame(tx, {
                  gameId: game.id, event: 'effect.removed', payload: { playerId: removed.player_id, kind: removed.kind },
                })
              }
              const effect = await effects.upsert(tx, {
                playerId: participant.id, kind: 'cursed_dice', expiresRound: targetRound + 1,
              })
              await realtime.sendGame(tx, {
                gameId: game.id, event: 'effect.applied', payload: { effect: toEffect(effect) },
              })
            }
            break
          }
        }

        const updated = await players.update(tx, moved)

        if (finished) {
          const updatedGame = await games.update(tx, {
            ...game,
            state: { type: 'finished', winnerId: player.id },
            started: false,
            finished: true,
          })
          await realtime.sendGame(tx, {
            gameId: game.id,
            event: 'game.updated',
            payload: { game: toGame(updatedGame) },
          })
        } else {
          await turns.advance(tx, { game })
        }

        return { value, position: updated.position }
      })

      return jsonResponse(result)
    },
  ),
}
