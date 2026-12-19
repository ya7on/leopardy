import type { Player } from './dto.ts'

export type Events = {
  'player.moved': {
    eventId: string
    player: Player
    value: number
  }
}

export type BroadcastEvent = {
  [E in keyof Events]: { event: E; payload: Events[E] }
}[keyof Events]
