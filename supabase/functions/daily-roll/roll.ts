import { transaction } from '../_shared/db.ts'
import { create as createDiceRoll } from '../_shared/repo/dice-rolls/create.ts'
import { create as createMovement } from '../_shared/repo/player-movements/create.ts'
import { getByUserId } from '../_shared/repo/players/get-by-user-id.ts'
import { move } from '../_shared/repo/players/move.ts'
import { Err, Ok } from '../_shared/result.ts'

type DailyRoll = { value: number; position: number }

export function dailyRoll(userId: string, gameId: string) {
  return transaction<DailyRoll | null>(async db => {
    const players = await getByUserId(db, userId, gameId)
    if (!players.ok) return players
    const [player] = players.value
    if (!player) return Ok(null)

    const rolls = await createDiceRoll(db)
    if (!rolls.ok) return rolls
    const [roll] = rolls.value
    if (!roll) return Err(new Error('Roll was not created'))

    const movement = await createMovement(db, player.id, roll.id)
    if (!movement.ok) return movement
    if (!movement.value.length) return Err(new Error('Movement was not created'))

    const updated = await move(db, player.id, roll.value)
    if (!updated.ok) return updated
    const [row] = updated.value
    if (!row) return Err(new Error('Player was not updated'))

    return Ok({ value: roll.value, position: row.position })
  })
}
