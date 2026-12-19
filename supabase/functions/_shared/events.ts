import type { Player } from './dto.ts'

export type GameEvents = {
  'player.moved': {
    eventId: string
    player: Player
    value: number
  }
}
