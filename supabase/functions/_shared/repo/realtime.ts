import type { QueryExecutor } from '../db.ts'
import type { GameEvents } from '../events.ts'

type SendGameInput<E extends keyof GameEvents> = {
  gameId: string
  event: E
  payload: GameEvents[E]
}

export async function sendGame<E extends keyof GameEvents>(
  db: QueryExecutor,
  { gameId, event, payload }: SendGameInput<E>,
): Promise<void> {
  await db.query('SELECT realtime.send($1::JSONB, $2, $3, TRUE)', [payload, event, `game:${gameId}`])
}
