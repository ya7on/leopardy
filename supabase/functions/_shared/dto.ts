import type { Game as GameRow } from './repo/games.ts'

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
