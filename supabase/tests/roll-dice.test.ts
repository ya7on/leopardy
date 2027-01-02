import assert from 'node:assert/strict'
import type { BroadcastEvent } from '../functions/_shared/events.ts'
import * as effects from '../functions/_shared/repo/effects.ts'
import * as inventory from '../functions/_shared/repo/inventory.ts'
import { assertBroadcasts, assertTurnEvents, createBoard, removeGame, request, type TestTile, withUsers } from './local-supabase.ts'

const path = '/functions/v1/roll-dice'

function playerUpdate(id: string, userId: string, position: number, coins: number): BroadcastEvent {
  return { event: 'player.updated', payload: { player: { id, userId, position, coins } } }
}

async function gameUpdate(gameId: string, token: string, playerId: string, round: number): Promise<BroadcastEvent> {
  const response = await request('/functions/v1/get-game', { gameId }, token)
  assert.equal(response.status, 200)
  assert.deepEqual(response.body.game.state, { type: 'player_turn', round, playerId })
  assert.ok(response.body.game.startedAt)
  assert.equal(response.body.game.finishedAt, null)
  return { event: 'game.updated', payload: response.body }
}

Deno.test('roll-dice checks access and game activity and allows consecutive solo turns', async () => {
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    async function assertState(round: number, position: number, coins: number) {
      const { rows } = await db.query(`
        SELECT g.state, p.position, p.coins
        FROM public.players AS p
        JOIN public.games AS g ON g.id = p.game_id
        WHERE p.id = $1
      `, [playerId])
      assert.deepEqual(rows, [{ state: { type: 'player_turn', round, playerId }, position, coins }])
    }
    const roll = () => request(path, {
      gameId, userId: otherId, playerId: crypto.randomUUID(), min: 99, max: 99, value: 99,
    }, token)
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    assert.equal((await roll()).status, 404, 'The game does not exist')

    await createBoard(db, boardId, Array<TestTile>(25).fill('bonus'))
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'DCE222', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [gameId, otherId])
      assert.equal((await roll()).status, 404, 'The caller cannot roll for someone else')
      await db.query('DELETE FROM public.players WHERE game_id = $1', [gameId])

      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, position, coins)
        VALUES ($1, $2, $3, 7, 12)
      `, [playerId, gameId, id])

      const beforeStart = await roll()
      assert.equal(beforeStart.status, 403, 'The game has not started')
      assert.equal(beforeStart.body.code, 'FORBIDDEN')
      const startedAt = '2020-01-01T00:00:00.123Z'
      await db.query('UPDATE public.games SET started_at = $2, finished_at = NOW() WHERE id = $1', [gameId, startedAt])
      const finished = await roll()
      assert.equal(finished.status, 403, 'The game has finished')
      assert.equal(finished.body.code, 'FORBIDDEN')

      await db.query('UPDATE public.games SET finished_at = NULL WHERE id = $1', [gameId])
      assert.equal((await roll()).status, 403, 'A start time alone does not allow a roll in the lobby')
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'player_turn', round: 1, playerId },
      ])
      assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
      await assertState(1, 7, 12)
      await assertBroadcasts(db, `game:${gameId}`)

      const maxCoins = 2_147_483_647
      await db.query('UPDATE public.players SET coins = $2 WHERE id = $1', [playerId, maxCoins])
      assert.equal((await roll()).status, 500)
      await assertState(1, 7, maxCoins)
      await assertBroadcasts(db, `game:${gameId}`)

      await db.query('UPDATE public.players SET coins = 12 WHERE id = $1', [playerId])
      const response = await roll()
      assert.equal(response.status, 200)
      const { value, position } = response.body
      assert.ok(Number.isInteger(value) && value >= 1 && value <= 6)
      assert.equal(position, 7 + value)
      await assertState(2, position, 17)
      const { rows } = await db.query('SELECT started_at = $2 AS unchanged FROM public.games WHERE id = $1', [
        gameId, startedAt,
      ])
      assert.equal(rows[0].unchanged, true)
      await assertTurnEvents(db, gameId,
        playerUpdate(playerId, id, position, 12),
        playerUpdate(playerId, id, position, 17),
        await gameUpdate(gameId, token, playerId, 2),
      )
      await assertBroadcasts(db, `user:${id}`)
      await assertBroadcasts(db, `user:${otherId}`)

      const [first, second] = await Promise.all([roll(), roll()])
      assert.equal(first.status, 200)
      assert.equal(second.status, 200)
      await assertState(4, position + first.body.value + second.body.value, 27)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

for (const { kind, min, max } of [
  { kind: 'cursed_dice', min: 1, max: 3 },
  { kind: 'golden_dice', min: 4, max: 6 },
] as const) {
  Deno.test(`roll-dice limits rolls to ${min} thru ${max} for a player with ${kind}`, async () => {
    await withUsers(async (db, { id, token }) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const playerId = crypto.randomUUID()
      await createBoard(db, boardId, Array<TestTile>(30).fill('bonus'))
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'DCE228', NOW(), $4)
        `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
        await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
        await effects.upsert(db, { playerId, kind, remainingTurns: 4 })
        let position = 0
        for (let round = 1; round <= 4; round++) {
          const roll = await request(path, { gameId }, token)
          assert.equal(roll.status, 200)
          const { value } = roll.body
          assert.ok(Number.isInteger(value) && value >= min && value <= max)
          position += value
          assert.equal(roll.body.position, position)
          const remaining = await effects.list(db, { playerIds: [playerId] })
          assert.deepEqual(remaining.map(effect => effect.remaining_turns), round < 4 ? [4 - round] : [])
        }
        const next = await request(path, { gameId }, token)
        assert.equal(next.status, 200)
        assert.ok(Number.isInteger(next.body.value) && next.body.value >= 1 && next.body.value <= 6)
        assert.equal(next.body.position, position + next.body.value)
      } finally {
        await removeGame(db, gameId, boardId, id)
      }
    })
  })
}

Deno.test('roll-dice follows list-players order and rejects concurrent repeat turns', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [a, b] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      const roll = (token: string) => request(path, { gameId, playerId: a, userId: first.id }, token)
      const tiles: TestTile[] = Array.from({ length: 12 }, (_, i) => i % 2 === 0 ? 'penalty' : 'bonus')
      await createBoard(db, boardId, tiles)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, name, started_at, state)
          VALUES ($1, $2, $3, 'DCE223', 'Turns', NOW(), $4)
        `, [gameId, boardId, first.id, { type: 'player_turn', round: 1, playerId: a }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, created_at)
          VALUES ($1, $3, $4, NOW()), ($2, $3, $5, NOW())
        `, [b, a, gameId, second.id, first.id])

        await effects.upsert(db, { playerId: a, kind: 'cursed_dice', remainingTurns: 2 })
        const denied = await roll(second.token)
        assert.equal(denied.status, 403)
        assert.equal(denied.body.code, 'FORBIDDEN')
        await assertBroadcasts(db, `game:${gameId}`)
        await assertBroadcasts(db, `user:${second.id}`)
        const attempts = await Promise.all([roll(first.token), roll(first.token)])
        assert.deepEqual(attempts.map(r => r.status).sort(), [200, 403])
        const position = attempts.find(r => r.status === 200)!.body.position
        const messages = [playerUpdate(a, first.id, position, 0)]
        if (tiles[position - 1] === 'bonus') messages.push(playerUpdate(a, first.id, position, 5))
        const effect = { playerId: a, kind: 'cursed_dice', remainingTurns: 1 } as const
        await assertTurnEvents(db, gameId, ...messages, await gameUpdate(gameId, second.token, b, 1),
          { event: 'effect.updated', payload: { effect } },
        )
        const secondTurn = await roll(second.token)
        assert.equal(secondTurn.status, 200)
        const nextRound = await request('/functions/v1/get-game', { gameId }, first.token)
        assert.deepEqual(nextRound.body.game.state, { type: 'player_turn', round: 2, playerId: a })
        const list = () => request('/functions/v1/list-effects', { gameId }, first.token)
        assert.deepEqual((await list()).body, { effects: [effect] })
        const thirdTurn = await roll(first.token)
        assert.equal(thirdTurn.status, 200)
        assert.deepEqual((await list()).body, { effects: [] })

        const game = await db.query(`
          SELECT board_id, created_by, join_code, name, state
          FROM public.games WHERE id = $1
        `, [gameId])
        assert.deepEqual(game.rows, [{
          board_id: boardId, created_by: first.id, join_code: 'DCE223', name: 'Turns',
          state: { type: 'player_turn', round: 2, playerId: b },
        }])
        const players = await db.query('SELECT id, position FROM public.players WHERE game_id = $1 ORDER BY id', [gameId])
        assert.deepEqual(players.rows, [
          { id: a, position: position + thirdTurn.body.value },
          { id: b, position: secondTurn.body.value },
        ])
      } finally {
        await removeGame(db, gameId, boardId, first.id)
        await db.query('DELETE FROM realtime.messages WHERE topic = $1', [`user:${second.id}`])
      }
    })
  })
})

Deno.test('roll-dice stops at the finish and broadcasts the finished game once for competing players', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const players = [first, second].map(user => ({ ...user, playerId: crypto.randomUUID() }))
      await createBoard(db, boardId, ['gift', 'bonus', 'bonus', 'bonus', 'bonus'])
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'DCE224', NOW(), $4)
        `, [gameId, boardId, first.id, { type: 'player_turn', round: 1, playerId: players[1].playerId }])
        for (const { id, playerId } of players) {
          await db.query(`
            INSERT INTO public.players (id, game_id, user_id, position) VALUES ($1, $2, $3, 5)
          `, [playerId, gameId, id])
          await effects.upsert(db, { playerId, kind: 'cursed_dice', remainingTurns: 1 })
        }

        const before = await effects.list(db, { gameIds: [gameId] })
        const results = await Promise.all(players.map(async player => ({
          player, response: await request(path, { gameId }, player.token),
        })))
        const [{ player: other, response: denied }, { player: winner, response: roll }] = results
        assert.equal(roll.status, 200)
        assert.equal(denied.status, 403)
        assert.equal((await request(path, { gameId }, other.token)).status, 403, 'The game has ended')
        assert.equal(roll.body.position, 6)
        assert.ok(roll.body.value >= 1 && roll.body.value <= 3)
        assert.deepEqual(await effects.list(db, { gameIds: [gameId] }), before)
        const saved = await db.query(`
          SELECT id, position FROM public.players WHERE game_id = $1 ORDER BY position
        `, [gameId])
        assert.deepEqual(saved.rows, [
          { id: other.playerId, position: 5 },
          { id: winner.playerId, position: 6 },
        ])

        const game = await request('/functions/v1/get-game', { gameId }, other.token)
        assert.equal(game.status, 200)
        assert.ok(game.body.game.finishedAt)
        assert.deepEqual(game.body.game.state, { type: 'finished', winnerId: winner.playerId })
        await assertTurnEvents(db, gameId,
          playerUpdate(winner.playerId, winner.id, 6, 0),
          { event: 'game.updated', payload: game.body },
        )
        await assertBroadcasts(db, `user:${winner.id}`)
        await assertBroadcasts(db, `user:${other.id}`)
      } finally {
        await removeGame(db, gameId, boardId, first.id)
        await db.query('DELETE FROM realtime.messages WHERE topic = $1', [`user:${second.id}`])
      }
    })
  })
})

Deno.test('roll-dice sends the move first and sends a new balance only if the tile changes it', async () => {
  await withUsers(async (db, { id, token }) => {
    for (const { kind, coins, amount } of [
      { kind: 'bonus', coins: 7, amount: 5 },
      { kind: 'penalty', coins: 7, amount: -5 },
      { kind: 'penalty', coins: 3, amount: -3 },
      { kind: 'penalty', coins: 0, amount: 0 },
      { kind: 'portal', coins: 7, amount: 0 },
    ] as const) {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const playerId = crypto.randomUUID()
      await createBoard(db, boardId, Array.from({ length: 13 }, (_, index) =>
        kind === 'portal' ? { kind, destination: index } : kind
      ))
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'DCE225', NOW(), $4)
        `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, position, coins)
          VALUES ($1, $2, $3, 7, $4)
        `, [playerId, gameId, id, coins])

        const response = await request(path, { gameId }, token)
        assert.equal(response.status, 200)
        const saved = await db.query('SELECT position, coins FROM public.players WHERE id = $1', [playerId])
        const { position } = response.body
        assert.equal(position, 7 + response.body.value)
        assert.deepEqual(saved.rows, [{ position, coins: coins + amount }], `${kind} with ${coins} coins`)
        const messages = [playerUpdate(playerId, id, position, coins)]
        if (amount !== 0) messages.push(playerUpdate(playerId, id, position, coins + amount))
        await assertTurnEvents(db, gameId, ...messages, await gameUpdate(gameId, token, playerId, 2))
        await assertBroadcasts(db, `user:${id}`)
      } finally {
        await removeGame(db, gameId, boardId, id)
      }
    }
  })
})

Deno.test('a concurrent purchase can only succeed before roll-dice passes the turn to another player', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const [playerId, otherPlayerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
    await createBoard(db, boardId, Array<TestTile>(6).fill('bonus'))
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'DCE229', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, coins)
        VALUES ($1, $2, $3, 10), ($4, $2, $5, 0)
      `, [playerId, gameId, id, otherPlayerId, otherId])

      const [roll, purchase] = await Promise.all([
        request(path, { gameId }, token),
        request('/functions/v1/buy-item', { gameId, itemId: item.id }, token),
      ])
      assert.equal(roll.status, 200)
      if (purchase.status === 200) {
        assert.equal(purchase.body.player.position, 0)
      } else {
        assert.equal(purchase.status, 403)
        assert.equal(purchase.body.code, 'FORBIDDEN')
      }
      const { rows } = await db.query(`
        SELECT p.position, p.coins, g.state, i.item_id
        FROM public.players AS p
        JOIN public.games AS g ON g.id = p.game_id
        LEFT JOIN public.inventory AS i ON i.player_id = p.id
        WHERE p.id = $1
      `, [playerId])
      const state = { type: 'player_turn', round: 1, playerId: otherPlayerId }
      const bought = purchase.status === 200
      assert.deepEqual(rows, [{
        position: roll.body.value, coins: bought ? 10 : 15, state, item_id: bought ? item.id : null,
      }])
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('roll-dice moves the player through one portal and ignores the bonus or portal at the destination', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    await createBoard(db, boardId, [
      ...Array<TestTile>(6).fill({ kind: 'portal', destination: 6 }),
      'bonus',
      ...Array<TestTile>(6).fill({ kind: 'portal', destination: 0 }),
    ])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'DCE242', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])

      for (const { start, position, round } of [
        { start: 0, position: 7, round: 2 },
        { start: 7, position: 1, round: 3 },
      ]) {
        const roll = await request(path, { gameId }, token)
        assert.equal(roll.status, 200)
        assert.ok(roll.body.value >= 1 && roll.body.value <= 6)
        assert.equal(roll.body.position, position)
        const saved = await db.query('SELECT position, coins FROM public.players WHERE id = $1', [playerId])
        assert.deepEqual(saved.rows, [{ position, coins: 0 }])
        await assertTurnEvents(db, gameId,
          playerUpdate(playerId, id, start + roll.body.value, 0),
          playerUpdate(playerId, id, position, 0),
          await gameUpdate(gameId, token, playerId, round),
        )
        await db.query('DELETE FROM realtime.messages WHERE topic = $1', [`game:${gameId}`])
      }
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

for (const { current, next, round, golden } of [
  { current: 0, next: 1, round: 2 },
  { current: 1, next: 2, round: 2 },
  { current: 2, next: 0, round: 3 },
  { current: 1, next: 2, round: 2, golden: true },
]) {
  const action = golden ? 'replaces golden_dice for' : 'affects the next turn of'
  Deno.test(`curse on turn ${current + 1} of round 2 ${action} each player`, async () => {
    await withUsers(async (db, owner) => {
      await withUsers(async (_, guest) => {
        const boardId = crypto.randomUUID()
        const gameId = crypto.randomUUID()
        const playerIds = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()].sort()
        const playerId = playerIds[current]
        const users = [owner.otherId, guest.id]
        users.splice(current, 0, owner.id)
        await createBoard(db, boardId, Array<TestTile>(6).fill('curse'))
        try {
          await db.query(`
            INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
            VALUES ($1, $2, $3, 'DCE244', NOW(), $4)
          `, [gameId, boardId, owner.id, { type: 'player_turn', round: 2, playerId }])
          for (const [i, id] of playerIds.entries()) {
            await db.query(`
              INSERT INTO public.players (id, game_id, user_id, created_at)
              VALUES ($1, $2, $3, $4)
            `, [id, gameId, users[i], new Date(Date.UTC(2020, 0, i + 1))])
            if (golden) await effects.upsert(db, { playerId: id, kind: 'golden_dice', remainingTurns: 1 })
          }

          const roll = await request(path, { gameId }, owner.token)
          assert.equal(roll.status, 200)
          const { value } = roll.body
          assert.ok(Number.isInteger(value) && value >= (golden ? 4 : 1) && value <= 6)
          assert.deepEqual(roll.body, { value, position: value })
          assert.deepEqual(await effects.list(db, { gameIds: [gameId] }), playerIds.map(id => ({
            player_id: id, kind: 'cursed_dice', remaining_turns: 1,
          })))
          await assertTurnEvents(db, gameId,
            playerUpdate(playerId, owner.id, value, 0),
            ...playerIds.flatMap((id, i): BroadcastEvent[] => {
              const applied: BroadcastEvent = {
                event: 'effect.applied',
                payload: { effect: { playerId: id, kind: 'cursed_dice', remainingTurns: i === current ? 2 : 1 } },
              }
              if (!golden) return [applied]
              return [{ event: 'effect.removed', payload: { playerId: id, kind: 'golden_dice' } }, applied]
            }),
            await gameUpdate(gameId, owner.token, playerIds[next], round),
            { event: 'effect.updated', payload: { effect: { playerId, kind: 'cursed_dice', remainingTurns: 1 } } },
          )
        } finally {
          await removeGame(db, gameId, boardId, owner.id)
        }
      })
    })
  })
}

Deno.test('a portal skips curse, a solo roll renews cursed_dice and a skip consumes it', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    await createBoard(db, boardId, [
      ...Array<TestTile>(6).fill({ kind: 'portal', destination: 6 }),
      ...Array<TestTile>(10).fill('curse'),
    ])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'DCE245', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      const roll = () => request(path, { gameId }, token)
      const list = () => effects.list(db, { playerIds: [playerId] })
      const portal = await roll()
      assert.equal(portal.status, 200)
      assert.equal(portal.body.position, 7)
      assert.deepEqual(await list(), [])
      await assertTurnEvents(db, gameId,
        playerUpdate(playerId, id, portal.body.value, 0),
        playerUpdate(playerId, id, 7, 0),
        await gameUpdate(gameId, token, playerId, 2),
      )

      const curse = await roll()
      assert.equal(curse.status, 200)
      assert.equal(curse.body.position, 7 + curse.body.value)
      const expected = [{ player_id: playerId, kind: 'cursed_dice', remaining_turns: 1 }]
      assert.deepEqual(await list(), expected)

      const repeat = await roll()
      assert.equal(repeat.status, 200)
      assert.ok(repeat.body.value >= 1 && repeat.body.value <= 3)
      assert.equal(repeat.body.position, curse.body.position + repeat.body.value)
      assert.deepEqual(await list(), expected)

      const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      const copy = await inventory.create(db, { playerId, itemId: item.id })
      const use = await request('/functions/v1/use-item', {
        gameId, inventoryItemId: copy.id, target: { mode: 'any_player', playerId },
      }, token)
      assert.equal(use.status, 200)
      assert.deepEqual(await list(), expected)

      const skip = await request('/functions/v1/skip-turn', { gameId, round: 4, playerId }, token)
      assert.equal(skip.status, 200)
      assert.deepEqual(await list(), [])
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('roll-dice and buy-item preserve both changes when the same player acts concurrently', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
    await createBoard(db, boardId, Array<TestTile>(6).fill('bonus'))
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'DCE226', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, coins) VALUES ($1, $2, $3, 10)
      `, [playerId, gameId, id])

      const [roll, purchase] = await Promise.all([
        request(path, { gameId }, token),
        request('/functions/v1/buy-item', { gameId, itemId: item.id }, token),
      ])
      assert.equal(roll.status, 200)
      assert.equal(purchase.status, 200)
      const { rows } = await db.query(`
        SELECT p.position, p.coins, g.state, i.item_id
        FROM public.players AS p
        JOIN public.games AS g ON g.id = p.game_id
        LEFT JOIN public.inventory AS i ON i.player_id = p.id
        WHERE p.id = $1
      `, [playerId])
      const state = { type: 'player_turn', round: 2, playerId }
      assert.deepEqual(rows, [{ position: roll.body.value, coins: 10, state, item_id: item.id }])
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('roll-dice sends game.updated after any gift, then effect.updated with zero turns before effect.removed', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const { rows: catalog } = await db.query('SELECT id, kind, drop_weight FROM public.items')
    const magnet = catalog.find(item => item.kind === 'magnet')
    const penalty = catalog.find(item => item.kind === 'penalty')
    const birthday = catalog.find(item => item.kind === 'birthday')
    const redistribution = catalog.find(item => item.kind === 'redistribution')
    const goldenDice = catalog.find(item => item.kind === 'golden_dice')
    assert.ok(magnet && penalty && birthday && redistribution && goldenDice)

    try {
      for (const reward of [magnet.id, penalty.id, birthday.id, redistribution.id, goldenDice.id, null]) {
        await db.query('UPDATE public.items SET drop_weight = CASE WHEN id = $1 THEN 2 END', [reward])
        const boardId = crypto.randomUUID()
        const gameId = crypto.randomUUID()
        const playerId = crypto.randomUUID()
        await createBoard(db, boardId, Array<TestTile>(6).fill('gift'))
        try {
          await db.query(`
            INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
            VALUES ($1, $2, $3, 'DCE227', NOW(), $4)
          `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
          await db.query(`
            INSERT INTO public.players (id, game_id, user_id, coins) VALUES ($1, $2, $3, 7)
          `, [playerId, gameId, id])

          await db.query(`
            INSERT INTO public.player_effects (player_id, kind, remaining_turns) VALUES ($1, 'cursed_dice', 1)
          `, [playerId])
          const response = await request(path, { gameId, userId: otherId }, token)
          assert.equal(response.status, 200)
          const { value } = response.body
          assert.deepEqual(response.body, { value, position: value })

          const saved = await db.query('SELECT position, coins FROM public.players WHERE id = $1', [playerId])
          assert.deepEqual(saved.rows, [{ position: value, coins: 7 }])
          const inventory = await db.query(`
            SELECT id, item_id, created_at FROM public.inventory WHERE player_id = $1
          `, [playerId])
          assert.deepEqual(inventory.rows.map(row => row.item_id), reward ? [reward] : [])
          const messages = [playerUpdate(playerId, id, value, 7)]
          if (reward) {
            const entry = inventory.rows[0]
            const inventoryItem = { id: entry.id, playerId, itemId: reward, createdAt: entry.created_at.toISOString() }
            messages.push({ event: 'inventory.added', payload: { inventoryItem } })
          }
          messages.push(await gameUpdate(gameId, token, playerId, 2))
          const effect = { playerId, kind: 'cursed_dice', remainingTurns: 0 } as const
          messages.push({ event: 'effect.updated', payload: { effect } })
          messages.push({ event: 'effect.removed', payload: { playerId, kind: 'cursed_dice' } })

          await assertTurnEvents(db, gameId, ...messages)
          await assertBroadcasts(db, `user:${id}`)
          await assertBroadcasts(db, `user:${otherId}`)
        } finally {
          await removeGame(db, gameId, boardId, id)
        }
      }
    } finally {
      for (const item of catalog) {
        await db.query('UPDATE public.items SET drop_weight = $2 WHERE id = $1', [item.id, item.drop_weight])
      }
    }
  })
})
