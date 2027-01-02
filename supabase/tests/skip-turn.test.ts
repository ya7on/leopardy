import assert from 'node:assert/strict'
import { toGame } from '../functions/_shared/dto.ts'
import * as turns from '../functions/_shared/ops/turns.ts'
import * as effects from '../functions/_shared/repo/effects.ts'
import * as games from '../functions/_shared/repo/games.ts'
import * as inventory from '../functions/_shared/repo/inventory.ts'
import * as players from '../functions/_shared/repo/players.ts'
import { assertBroadcasts, assertTurnEvents, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/skip-turn'

Deno.test('skip-turn requires a session, a game ID, a positive integer round and a player ID', async () => {
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  const body = { gameId, round: 1, playerId }
  assert.equal((await request(path, body)).status, 401)
  await withUsers(async (_, { token }) => {
    assert.equal((await request(path, body, token, 'PUT')).status, 400)
    for (const invalid of [
      { round: 1, playerId }, { ...body, gameId: 'bad' }, { gameId },
      { gameId, playerId }, { ...body, round: 0 }, { ...body, round: 1.5 }, { ...body, round: '1' },
      { gameId, round: 1 }, { ...body, playerId: 'bad' },
    ]) {
      const response = await request(path, invalid, token)
      assert.equal(response.status, 400)
      assert.equal(response.body.code, 'BAD_REQUEST')
    }
    assert.equal((await request(path, body, token)).status, 404)
  })
})

Deno.test('skip-turn requires membership, an active game and the current round', async () => {
  await withUsers(async (db, { id, token }) => {
    const gameId = crypto.randomUUID()
    const boardId = crypto.randomUUID()
    const skip = (round: number, playerId: string) => request(path, { gameId, round, playerId }, token)
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'SKP222', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      assert.equal((await skip(1, crypto.randomUUID())).status, 404, 'The creator must be a player')
      const player = await players.create(db, { gameId, userId: id })
      assert.equal((await skip(1, player.id)).status, 403, 'The game has not started')
      await db.query('UPDATE public.games SET started_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await skip(1, player.id)).status, 403, 'The game is still in the lobby')
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'player_turn', round: 1, playerId: player.id },
      ])
      assert.equal((await skip(2, player.id)).status, 403, 'The round has not started')
      const skipped = await skip(1, player.id)
      assert.equal(skipped.status, 200)
      assert.deepEqual(skipped.body.game.state, { type: 'player_turn', round: 2, playerId: player.id })
      assert.equal((await skip(1, player.id)).status, 403, 'The turn is over')
      await db.query('UPDATE public.games SET finished_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await skip(2, player.id)).status, 403, 'The game has finished')
      assert.deepEqual((await games.get(db, { gameId })).state, skipped.body.game.state)
      await assertBroadcasts(db, `game:${gameId}`, { event: 'game.updated', payload: skipped.body })
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('only the creator can skip a guest turn and concurrent skips advance it once', async () => {
  await withUsers(async (db, creator) => {
    await withUsers(async (_, guest) => {
      const gameId = crypto.randomUUID()
      const boardId = crypto.randomUUID()
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'SKP223', NOW(), '{"type":"lobby"}')
        `, [gameId, boardId, creator.id])
        const owner = await players.create(db, { gameId, userId: creator.id })
        const guestPlayer = await players.create(db, { gameId, userId: guest.id })
        await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
          gameId, { type: 'player_turn', round: 1, playerId: guestPlayer.id },
        ])
        const { rows: [cursedDice] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
        const copy = await inventory.create(db, { playerId: guestPlayer.id, itemId: cursedDice.id })
        const game = await games.get(db, { gameId })
        const participants = await players.list(db, { gameIds: [gameId] })
        const playerIds = participants.map(player => player.id)

        const body = { gameId, round: 1, playerId: guestPlayer.id }
        const denied = await request(path, { ...body, userId: creator.id }, guest.token)
        assert.equal(denied.status, 403)
        assert.equal(denied.body.code, 'FORBIDDEN')
        const skip = () => request(path, body, creator.token)
        const results = await Promise.all([skip(), skip()])
        assert.deepEqual(results.map(r => r.status).sort(), [200, 403])
        const skipped = results.find(r => r.status === 200)!.body
        const state: games.GameState = { type: 'player_turn', round: 2, playerId: owner.id }
        assert.deepEqual(skipped, { game: { ...toGame(game), state } })
        assert.deepEqual((await request('/functions/v1/get-game', { gameId }, guest.token)).body, skipped)
        assert.deepEqual(await players.list(db, { gameIds: [gameId] }), participants)
        assert.deepEqual(await inventory.list(db, { playerIds }), [copy])
        await assertBroadcasts(db, `game:${gameId}`, { event: 'game.updated', payload: skipped })

        const nextTurn = { gameId, round: 2, playerId: owner.id }
        const next = await request(path, nextTurn, creator.token)
        assert.equal(next.status, 200)
        assert.deepEqual(next.body.game.state, { type: 'player_turn', round: 2, playerId: guestPlayer.id })
        assert.equal((await request(path, nextTurn, creator.token)).status, 403, 'The player has changed')
      } finally {
        await removeGame(db, gameId, boardId, creator.id)
      }
    })
  })
})

Deno.test('skip-turn removes only the effects of the player who skips the turn', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const gameId = crypto.randomUUID()
    const boardId = crypto.randomUUID()
    const [first, second] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    const playerIds = [first, second]
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'SKP225', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId: first }])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, created_at)
        VALUES ($1, $3, $4, NOW()), ($2, $3, $5, NOW())
      `, [first, second, gameId, id, otherId])
      await db.query(`
        INSERT INTO public.player_effects (player_id, kind, remaining_turns)
        VALUES ($1, 'cursed_dice', 1), ($2, 'cursed_dice', 1)
      `, playerIds)

      const skip = (playerId: string) => request(path, { gameId, round: 1, playerId }, token)
      const middle = await skip(first)
      assert.equal(middle.status, 200)
      assert.deepEqual(await effects.list(db, { playerIds }), [
        { player_id: second, kind: 'cursed_dice', remaining_turns: 1 },
      ])
      await assertTurnEvents(db, gameId,
        { event: 'game.updated', payload: middle.body },
        { event: 'effect.updated', payload: { effect: { playerId: first, kind: 'cursed_dice', remainingTurns: 0 } } },
        { event: 'effect.removed', payload: { playerId: first, kind: 'cursed_dice' } },
      )
      await db.query('DELETE FROM realtime.messages WHERE topic = $1', [`game:${gameId}`])

      const last = await skip(second)
      assert.equal(last.status, 200)
      assert.deepEqual(last.body.game.state, { type: 'player_turn', round: 2, playerId: first })
      assert.deepEqual(await effects.list(db, { playerIds }), [])
      await assertTurnEvents(db, gameId,
        { event: 'game.updated', payload: last.body },
        { event: 'effect.updated', payload: { effect: { playerId: second, kind: 'cursed_dice', remainingTurns: 0 } } },
        { event: 'effect.removed', payload: { playerId: second, kind: 'cursed_dice' } },
      )
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('a rollback cancels the turn change, effect removal and broadcasts', async () => {
  await withUsers(async (db, { id }) => {
    const gameId = crypto.randomUUID()
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'SKP224', NOW(), '{"type":"lobby"}')
      `, [gameId, boardId, id])
      const player = await players.create(db, { gameId, userId: id })
      const state: games.GameState = { type: 'player_turn', round: 1, playerId: player.id }
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [gameId, state])
      await db.query(`
        INSERT INTO public.player_effects (player_id, kind, remaining_turns) VALUES ($1, 'cursed_dice', 1)
      `, [player.id])
      const rollback = new Error('Roll back the turn change')
      await assert.rejects(db.transaction(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        await turns.advance(tx, { game })
        assert.deepEqual(await effects.list(tx, { playerIds: [player.id] }), [])
        throw rollback
      }), error => error === rollback)
      assert.deepEqual((await games.get(db, { gameId })).state, state)
      assert.equal((await effects.list(db, { playerIds: [player.id] })).length, 1)
      await assertBroadcasts(db, `game:${gameId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})
