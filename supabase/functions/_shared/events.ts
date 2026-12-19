import type { InventoryItem, Player, PlayerPrivate } from './dto.ts'

export type BroadcastEvent =
  | { event: 'player.updated'; payload: { player: Player } }
  | { event: 'player-private.updated'; payload: { playerPrivate: PlayerPrivate } }
  | { event: 'inventory.added'; payload: { item: InventoryItem } }
