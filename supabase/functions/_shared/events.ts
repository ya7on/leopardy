import type { Game, InventoryItem, Player } from './dto.ts'

export type BroadcastEvent =
  | { event: 'game.updated'; payload: { game: Game } }
  | { event: 'player.created'; payload: { player: Player } }
  | { event: 'player.updated'; payload: { player: Player } }
  | { event: 'inventory.added'; payload: { inventoryItem: InventoryItem } }
  | { event: 'inventory.removed'; payload: { inventoryItemId: string; playerId: string; itemId: string } }
