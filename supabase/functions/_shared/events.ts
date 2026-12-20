import type { Game, InventoryItem, Player, PlayerPrivate } from './dto.ts'

export type BroadcastEvent =
  | { event: 'game.updated'; payload: { game: Game } }
  | { event: 'player.updated'; payload: { player: Player } }
  | { event: 'player-private.updated'; payload: { playerPrivate: PlayerPrivate } }
  | { event: 'inventory.added'; payload: { item: InventoryItem } }
