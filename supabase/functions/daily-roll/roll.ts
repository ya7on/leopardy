import { transaction } from '../_shared/db.ts'
import { advancePlayer } from '../_shared/repo/games/advance-player.ts'
import { createDiceRoll } from '../_shared/repo/games/create-dice-roll.ts'
import { createPlayerMovement } from '../_shared/repo/games/create-player-movement.ts'
import { lockActivePlayer } from '../_shared/repo/games/lock-active-player.ts'
import { Err, Ok } from '../_shared/result.ts'

type DailyRoll = { value: number; position: number }

export function dailyRoll(userId: string, gameId: string) {
  return transaction<DailyRoll | null>(async db => {
    const players = await lockActivePlayer(db, userId, gameId)
    if (!players.ok) return players
    const [player] = players.value
    if (!player) return Ok(null)

    const rolls = await createDiceRoll(db)
    if (!rolls.ok) return rolls
    const [roll] = rolls.value
    if (!roll) return Err(new Error('Roll was not created'))

    const movement = await createPlayerMovement(db, player.id, roll.id)
    if (!movement.ok) return movement
    if (!movement.value.length) return Err(new Error('Movement was not created'))

    const updated = await advancePlayer(db, player.id, roll.value)
    if (!updated.ok) return updated
    const [row] = updated.value
    if (!row) return Err(new Error('Player was not updated'))

    return Ok({ value: roll.value, position: row.position })
  })
}
