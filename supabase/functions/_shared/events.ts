import type { Effect, Game, InventoryItem, Player } from './dto.ts'
import type { EffectKind } from './repo/effects.ts'

export type BroadcastEvent =
  | { event: 'game.updated'; payload: { game: Game } }
  | { event: 'player.created'; payload: { player: Player } }
  | { event: 'player.updated'; payload: { player: Player } }
  | { event: 'inventory.added'; payload: { inventoryItem: InventoryItem } }
  | { event: 'inventory.removed'; payload: { inventoryItemId: string; playerId: string; itemId: string } }
  | { event: 'effect.applied'; payload: { effect: Effect } }
  | { event: 'effect.updated'; payload: { effect: Effect } }
  | { event: 'effect.removed'; payload: { playerId: string; kind: EffectKind } }
