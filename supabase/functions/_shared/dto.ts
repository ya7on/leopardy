import type { BoardRow, CurvePoint, Tile } from './repo/boards.ts'
import type { GameRow } from './repo/games.ts'
import type { InventoryEntryRow } from './repo/inventory.ts'
import type { ItemKind, ItemRow, TargetMode } from './repo/items.ts'
import type { PlayerRow } from './repo/players.ts'
import type { UserRow } from './repo/users.ts'

export type Board = {
  id: string
  name: string
  tiles: Tile[]
  curve: CurvePoint[]
}

export function toBoard(board: BoardRow): Board {
  return {
    id: board.id,
    name: board.name,
    tiles: board.tiles,
    curve: board.curve,
  }
}

export type GameState =
  | { type: 'lobby' }
  | { type: 'player_turn'; round: number; playerId: string }
  | { type: 'finished'; winnerId: string }

function toGameState(state: GameRow['state']): GameState {
  switch (state.type) {
    case 'lobby':
      return { type: state.type }
    case 'player_turn':
      return { type: state.type, round: state.round, playerId: state.player_id }
    case 'finished':
      return { type: state.type, winnerId: state.winner_id }
  }
}

export type Game = {
  id: string
  boardId: string
  createdBy: string
  joinCode: string
  name: string | null
  state: GameState
  turnNumber: number
  startedAt: string | null
  finishedAt: string | null
}

export function toGame(game: GameRow): Game {
  return {
    id: game.id,
    boardId: game.board_id,
    createdBy: game.created_by,
    joinCode: game.join_code,
    name: game.name,
    state: toGameState(game.state),
    turnNumber: game.turn_number,
    startedAt: game.started_at?.toISOString() ?? null,
    finishedAt: game.finished_at?.toISOString() ?? null,
  }
}

export type User = {
  id: string
  displayName: string
}

export function toUser(user: UserRow): User {
  return {
    id: user.id,
    displayName: user.display_name,
  }
}

export type Player = {
  id: string
  userId: string
  position: number
  coins: number
}

export function toPlayer(player: PlayerRow): Player {
  return {
    id: player.id,
    userId: player.user_id,
    position: player.position,
    coins: player.coins,
  }
}

export type Item = {
  id: string
  kind: ItemKind
  targetMode: TargetMode
  price: number | null
}

export function toItem(item: ItemRow): Item {
  return {
    id: item.id,
    kind: item.kind,
    targetMode: item.target_mode,
    price: item.price,
  }
}

export type InventoryItem = {
  id: string
  playerId: string
  itemId: string
  createdAt: string
}

export function toInventoryItem(entry: InventoryEntryRow): InventoryItem {
  return {
    id: entry.id,
    playerId: entry.player_id,
    itemId: entry.item_id,
    createdAt: entry.created_at.toISOString(),
  }
}
