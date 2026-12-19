import type { InventoryItem, MyPlayer, Player } from './dto.ts'

export type BroadcastEvent =
  | { event: 'player.updated'; payload: { player: Player } }
  | { event: 'my-player.updated'; payload: { gameId: string; myPlayer: MyPlayer } }
  | { event: 'inventory.added'; payload: { item: InventoryItem } }
