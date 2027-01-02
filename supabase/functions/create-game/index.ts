import { randomInt } from 'node:crypto'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { InternalServerError, middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import { withTelemetry } from '../_shared/middlewares/with-telemetry.ts'
import * as boards from '../_shared/repo/boards.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import { jsonResponse } from '../_shared/response.ts'

const JOIN_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const JOIN_CODE_LENGTH = 6
const MAX_JOIN_CODE_ATTEMPTS = 5

function generateJoinCode(): string {
  return Array.from(
    { length: JOIN_CODE_LENGTH },
    () => JOIN_CODE_ALPHABET[randomInt(JOIN_CODE_ALPHABET.length)],
  ).join('')
}

const CreateGameRequest = z.object({
  boardId: z.uuid(),
  name: z.string()
    .trim()
    .min(1)
    .max(64)
    .regex(/^[a-zA-Zа-яА-ЯёЁ0-9 ]+$/)
    .nullable()
    .default(null),
})

type CreateGameResponse = {
  game: Game
}

export default {
  fetch: pipeline(
    [
      withTelemetry(),
      withSupabase({ auth: 'user', errors: middlewareErrors }),
      withErrors(),
      withMethod('POST'),
    ],
    async (req, { userClaims }): Promise<Response> => {
      if (!userClaims) throw new UnauthorizedError()

      const userId = userClaims.id
      const { boardId, name } = CreateGameRequest.parse(await req.json().catch(() => null))

      const result = await getDatabase().transaction<CreateGameResponse>(async tx => {
        const board = await boards.get(tx, { boardId })
        for (let attempt = 0; attempt < MAX_JOIN_CODE_ATTEMPTS; attempt++) {
          const game = await games.tryCreate(tx, {
            boardId: board.id, createdBy: userId, joinCode: generateJoinCode(), name, state: { type: 'lobby' },
          })
          if (!game) continue

          await players.create(tx, { gameId: game.id, userId })
          return { game: toGame(game) }
        }
        throw new InternalServerError('Could not assign a join code')
      })

      return jsonResponse(result)
    },
  ),
}
