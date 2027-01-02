import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { toEffect, toPlayer } from '../_shared/dto.ts'
import { BadRequestError, ForbiddenError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as effects from '../_shared/repo/effects.ts'
import * as games from '../_shared/repo/games.ts'
import * as inventory from '../_shared/repo/inventory.ts'
import * as items from '../_shared/repo/items.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

const CURSED_DICE_TURNS = 1
const GOLDEN_DICE_TURNS = 1
const MAGNET_COINS = 5
const PENALTY_COINS = 5
const BIRTHDAY_COINS = 3

const UseItemRequest = z.object({
  gameId: z.uuid(),
  inventoryItemId: z.uuid(),
  target: z.discriminatedUnion('mode', [
    z.strictObject({ mode: z.literal('self') }),
    z.strictObject({ mode: z.literal('other_player'), playerId: z.uuid() }),
    z.strictObject({ mode: z.literal('any_player'), playerId: z.uuid() }),
  ]),
})

type UseItemResponse = { inventoryItemId: string }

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
      const { gameId, inventoryItemId, target } = UseItemRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<UseItemResponse>(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const player = await players.getByUserIdForUpdate(tx, { userId, gameId: game.id })
        if (game.started_at === null || game.finished_at !== null || game.state.type !== 'player_turn') {
          throw new ForbiddenError('Game is not active')
        }
        if (game.state.playerId !== player.id) throw new ForbiddenError('Not your turn')

        const entry = await inventory.remove(tx, { playerId: player.id, inventoryItemId })
        const item = await items.get(tx, { itemId: entry.item_id })
        await realtime.sendGame(tx, {
          gameId: player.game_id,
          event: 'inventory.removed',
          payload: { inventoryItemId: entry.id, playerId: entry.player_id, itemId: entry.item_id },
        })

        switch (item.kind) {
          case 'cursed_dice': {
            if (target.mode !== 'any_player') throw new BadRequestError('Invalid target mode')
            const targetPlayer = await players.getForUpdate(tx, { playerId: target.playerId, gameId: game.id })

            const participants = await players.list(tx, { gameIds: [game.id] })
            const current = participants.findIndex(p => p.id === player.id)
            const selected = participants.findIndex(p => p.id === targetPlayer.id)
            const targetRound = selected >= current ? game.state.round : game.state.round + 1
            const removed = await effects.remove(tx, { playerId: targetPlayer.id, kind: 'golden_dice' })
            if (removed) {
              await realtime.sendGame(tx, {
                gameId: game.id, event: 'effect.removed', payload: { playerId: removed.player_id, kind: removed.kind },
              })
            }
            const effect = await effects.upsert(tx, {
              playerId: targetPlayer.id, kind: item.kind, expiresRound: targetRound + CURSED_DICE_TURNS,
            })
            await realtime.sendGame(tx, {
              gameId: game.id, event: 'effect.applied', payload: { effect: toEffect(effect) },
            })
            break
          }
          case 'golden_dice': {
            if (target.mode !== 'any_player') throw new BadRequestError('Invalid target mode')
            const targetPlayer = await players.getForUpdate(tx, { playerId: target.playerId, gameId: game.id })

            const participants = await players.list(tx, { gameIds: [game.id] })
            const current = participants.findIndex(p => p.id === player.id)
            const selected = participants.findIndex(p => p.id === targetPlayer.id)
            const targetRound = selected >= current ? game.state.round : game.state.round + 1
            const removed = await effects.remove(tx, { playerId: targetPlayer.id, kind: 'cursed_dice' })
            if (removed) {
              await realtime.sendGame(tx, {
                gameId: game.id, event: 'effect.removed', payload: { playerId: removed.player_id, kind: removed.kind },
              })
            }
            const effect = await effects.upsert(tx, {
              playerId: targetPlayer.id, kind: item.kind, expiresRound: targetRound + GOLDEN_DICE_TURNS,
            })
            await realtime.sendGame(tx, {
              gameId: game.id, event: 'effect.applied', payload: { effect: toEffect(effect) },
            })
            break
          }
          case 'magnet': {
            if (target.mode !== 'other_player') throw new BadRequestError('Invalid target mode')
            const targetPlayer = await players.getForUpdate(tx, { playerId: target.playerId, gameId: game.id })
            if (targetPlayer.id === player.id) throw new BadRequestError('Invalid target player')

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
          case 'penalty': {
            if (target.mode !== 'other_player') throw new BadRequestError('Invalid target mode')
            const targetPlayer = await players.getForUpdate(tx, { playerId: target.playerId, gameId: game.id })
            if (targetPlayer.id === player.id) throw new BadRequestError('Invalid target player')

            const amount = Math.min(PENALTY_COINS, targetPlayer.coins)
            if (amount === 0) break

            const updatedTarget = await players.update(tx, { ...targetPlayer, coins: targetPlayer.coins - amount })
            await realtime.sendGame(tx, {
              gameId: player.game_id, event: 'player.updated', payload: { player: toPlayer(updatedTarget) },
            })
            break
          }
          case 'birthday': {
            if (target.mode !== 'self') throw new BadRequestError('Invalid target mode')

            const participants = await players.list(tx, { gameIds: [game.id] })
            let total = 0
            for (const participant of participants) {
              if (participant.id === player.id) continue
              const payer = await players.getForUpdate(tx, { playerId: participant.id, gameId: game.id })
              const amount = Math.min(BIRTHDAY_COINS, payer.coins)
              if (amount === 0) continue

              const updatedPayer = await players.update(tx, { ...payer, coins: payer.coins - amount })
              await realtime.sendGame(tx, {
                gameId: game.id, event: 'player.updated', payload: { player: toPlayer(updatedPayer) },
              })
              total += amount
            }
            if (total === 0) break

            const updated = await players.update(tx, { ...player, coins: player.coins + total })
            await realtime.sendGame(tx, {
              gameId: game.id, event: 'player.updated', payload: { player: toPlayer(updated) },
            })
            break
          }
          case 'redistribution': {
            if (target.mode !== 'self') throw new BadRequestError('Invalid target mode')

            const participants = await players.list(tx, { gameIds: [game.id] })
            const lockedPlayers: players.PlayerRow[] = []
            let total = 0
            for (const participant of participants) {
              const locked = participant.id === player.id
                ? player
                : await players.getForUpdate(tx, { playerId: participant.id, gameId: game.id })
              lockedPlayers.push(locked)
              total += locked.coins
            }

            const coins = Math.floor(total / lockedPlayers.length)
            for (const participant of lockedPlayers) {
              if (participant.coins === coins) continue
              const updated = await players.update(tx, { ...participant, coins })
              await realtime.sendGame(tx, {
                gameId: game.id, event: 'player.updated', payload: { player: toPlayer(updated) },
              })
            }
            break
          }
        }
        return { inventoryItemId: entry.id }
      })

      return jsonResponse(result)
    },
  ),
}
