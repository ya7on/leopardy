import type { BoardRow, CurvePoint, Tile } from './repo/boards.ts'
import type { EffectKind, EffectRow } from './repo/effects.ts'
import type { GameRow, GameState } from './repo/games.ts'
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

export type Game = {
  id: string
  boardId: string
  createdBy: string
  joinCode: string
  name: string | null
  state: GameState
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
    state: game.state,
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

export type Effect = {
  playerId: string
  kind: EffectKind
  remainingTurns: number
}

export function toEffect(effect: EffectRow): Effect {
  return {
    playerId: effect.player_id,
    kind: effect.kind,
    remainingTurns: effect.remaining_turns,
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
