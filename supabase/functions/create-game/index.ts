import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { withSupabase } from 'npm:@supabase/server@1.10.0'
import { z } from 'npm:zod@4.6.7'
import { getDatabase } from '../_shared/db.ts'
import { type Game, toGame } from '../_shared/dto.ts'
import { middlewareErrors, UnauthorizedError } from '../_shared/error.ts'
import { withErrors } from '../_shared/middlewares/with-errors.ts'
import { withMethod } from '../_shared/middlewares/with-method.ts'
import * as boards from '../_shared/repo/boards.ts'
import * as games from '../_shared/repo/games.ts'
import * as players from '../_shared/repo/players.ts'
import * as realtime from '../_shared/repo/realtime.ts'
import { jsonResponse } from '../_shared/response.ts'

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
        const game = await games.create(tx, { boardId: board.id, createdBy: userId, name })
        await players.create(tx, { gameId: game.id, userId })

        const response = { game: toGame(game) }
        await realtime.sendGame(tx, { gameId: game.id, event: 'game.created', payload: response })
        return response
      })

      return jsonResponse(result)
    },
  ),
}
