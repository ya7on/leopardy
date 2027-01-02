import type { QueryExecutor } from '../db.ts'
import { type Game, toEffect, toGame } from '../dto.ts'
import { ForbiddenError } from '../error.ts'
import * as effects from '../repo/effects.ts'
import * as games from '../repo/games.ts'
import * as players from '../repo/players.ts'
import * as realtime from '../repo/realtime.ts'

type TurnInput = { game: games.GameRow; finished?: boolean }

export async function advance(tx: QueryExecutor, { game, finished = false }: TurnInput): Promise<Game> {
  const { state } = game
  if (state.type !== 'player_turn') throw new ForbiddenError('Game is not active')

  let nextState: games.GameState
  if (finished) {
    nextState = { type: 'finished', winnerId: state.playerId }
  } else {
    const participants = await players.list(tx, { gameIds: [game.id] })
    const current = participants.findIndex(p => p.id === state.playerId)
    if (current < 0) throw new ForbiddenError('Player is not in the game')
    const next = participants[current + 1]
    nextState = next
      ? { ...state, playerId: next.id }
      : { type: 'player_turn', round: state.round + 1, playerId: participants[0].id }
  }

  const updatedGame = toGame(await games.update(tx, { ...game, state: nextState, started: false, finished }))
  await realtime.sendGame(tx, { gameId: game.id, event: 'game.updated', payload: { game: updatedGame } })

  const { removed, updated } = await effects.consumeTurn(tx, { playerId: state.playerId })
  for (const effect of removed) {
    await realtime.sendGame(tx, {
      gameId: game.id,
      event: 'effect.removed',
      payload: { playerId: effect.player_id, kind: effect.kind },
    })
  }
  for (const effect of updated) {
    await realtime.sendGame(tx, {
      gameId: game.id, event: 'effect.updated', payload: { effect: toEffect(effect) },
    })
  }
  return updatedGame
}
