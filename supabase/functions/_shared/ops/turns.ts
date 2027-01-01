import type { QueryExecutor } from '../db.ts'
import { type Game, toGame } from '../dto.ts'
import { ForbiddenError } from '../error.ts'
import * as effects from '../repo/effects.ts'
import * as games from '../repo/games.ts'
import * as players from '../repo/players.ts'
import * as realtime from '../repo/realtime.ts'

type TurnInput = { game: games.GameRow }

export async function advance(tx: QueryExecutor, { game }: TurnInput): Promise<Game> {
  const { state } = game
  if (state.type !== 'player_turn') throw new ForbiddenError('Game is not active')

  const participants = await players.list(tx, { gameIds: [game.id] })
  const current = participants.findIndex(p => p.id === state.playerId)
  const next = participants[current + 1]

  if (next) {
    const updated = await games.update(tx, {
      ...game,
      state: { ...state, playerId: next.id },
      started: false,
      finished: false,
    })
    const updatedGame = toGame(updated)
    await realtime.sendGame(tx, { gameId: game.id, event: 'game.updated', payload: { game: updatedGame } })
    return updatedGame
  } else {
    const round = state.round + 1
    const updated = await games.update(tx, {
      ...game,
      state: { type: 'player_turn', round, playerId: participants[0].id },
      started: false,
      finished: false,
    })
    const updatedGame = toGame(updated)
    await realtime.sendGame(tx, { gameId: game.id, event: 'game.updated', payload: { game: updatedGame } })

    const removed = await effects.removeExpired(tx, { gameId: game.id, round })
    for (const effect of removed) {
      await realtime.sendGame(tx, {
        gameId: game.id,
        event: 'effect.removed',
        payload: { playerId: effect.player_id, kind: effect.kind },
      })
    }
    return updatedGame
  }
}
