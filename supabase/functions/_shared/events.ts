import type { Player } from './dto.ts'

export type BroadcastEvent = {
  event: 'player.updated'
  payload: Player
}
