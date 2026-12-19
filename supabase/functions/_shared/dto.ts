import type { GameRow } from './repo/games.ts'
import type { PlayerRow } from './repo/players.ts'

export type Game = {
  id: string
  boardId: string
  name: string | null
  startsAt: string
  finishedAt: string | null
}

export function toGame(game: GameRow): Game {
  return {
    id: game.id,
    boardId: game.board_id,
    name: game.name,
    startsAt: game.starts_at.toISOString(),
    finishedAt: game.finished_at?.toISOString() ?? null,
  }
}

export type Player = {
  id: string
  position: number
  coins: number
}

export function toPlayer(player: PlayerRow): Player {
  return {
    id: player.id,
    position: player.position,
    coins: player.coins,
  }
}
