import type { InventoryItem, Player } from './dto.ts'

export type BroadcastEvent =
  | { event: 'player.updated'; payload: { player: Player } }
  | { event: 'inventory.added'; payload: { item: InventoryItem } }
