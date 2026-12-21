import type { BoardRow } from './repo/boards.ts'
import type { GameRow } from './repo/games.ts'
import type { InventoryEntryRow } from './repo/inventory.ts'
import type { ItemKind, ItemRow } from './repo/items.ts'
import type { PlayerMovementRow } from './repo/player-movements.ts'
import type { PlayerRow } from './repo/players.ts'
import type { TileKind, TileRow } from './repo/tiles.ts'

export type Board = {
  id: string
  name: string
}

export function toBoard(board: BoardRow): Board {
  return {
    id: board.id,
    name: board.name,
  }
}

export type Tile = {
  id: string
  position: number
  kind: TileKind
}

export function toTile(tile: TileRow): Tile {
  return {
    id: tile.id,
    position: tile.position,
    kind: tile.kind,
  }
}

export type Game = {
  id: string
  boardId: string
  name: string | null
  turnNumber: number
  startsAt: string
  finishedAt: string | null
}

export function toGame(game: GameRow): Game {
  return {
    id: game.id,
    boardId: game.board_id,
    name: game.name,
    turnNumber: game.turn_number,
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

export type PlayerPrivate = {
  gameId: string
  playerId: string
  lastRollAt: string | null
}

export function toPlayerPrivate(player: PlayerRow, movement: PlayerMovementRow | null): PlayerPrivate {
  return {
    gameId: player.game_id,
    playerId: player.id,
    lastRollAt: movement?.created_at.toISOString() ?? null,
  }
}

export type Item = {
  id: string
  kind: ItemKind
  price: number | null
}

export function toItem(item: ItemRow): Item {
  return {
    id: item.id,
    kind: item.kind,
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
