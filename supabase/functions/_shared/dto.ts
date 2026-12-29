import { z } from 'npm:zod@4.6.7'
import { InternalServerError } from './error.ts'
import type { BoardRow, CurvePoint, Tile } from './repo/boards.ts'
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

const PlayerId = z.uuid()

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
  if (game.state.type !== 'lobby') {
    const playerId = game.state.type === 'player_turn' ? game.state.playerId : game.state.winnerId
    if (!PlayerId.safeParse(playerId).success) throw new InternalServerError('Invalid player ID in game state')
  }

  return {
    id: game.id,
    boardId: game.board_id,
    createdBy: game.created_by,
    joinCode: game.join_code,
    name: game.name,
    state: game.state,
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
