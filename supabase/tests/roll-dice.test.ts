import assert from 'node:assert/strict'
import type { BroadcastEvent } from '../functions/_shared/events.ts'
import { assertBroadcasts, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/roll-dice'

async function gameUpdate(gameId: string, token: string): Promise<BroadcastEvent> {
  const response = await request('/functions/v1/get-game', { gameId }, token)
  assert.equal(response.status, 200)
  assert.equal(response.body.game.turnNumber, 1)
  assert.equal(response.body.game.finishedAt, null)
  return { event: 'game.updated', payload: response.body }
}

async function playerPrivateUpdate(gameId: string, token: string): Promise<BroadcastEvent> {
  const response = await request('/functions/v1/get-my-player', { gameId }, token)
  assert.equal(response.status, 200)
  assert.equal(response.body.gameId, gameId)
  assert.ok(response.body.lastRollAt)
  return { event: 'player-private.updated', payload: { playerPrivate: response.body } }
}

Deno.test('roll-dice checks access and game activity and allows consecutive solo turns', async () => {
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    async function countRolls() {
      const { rows } = await db.query<{ count: number }>('SELECT COUNT(*)::INTEGER AS count FROM public.dice_rolls')
      return rows[0].count
    }
    const initialRolls = await countRolls()
    const roll = () => request(path, {
      gameId, userId: otherId, playerId: crypto.randomUUID(), eventId: crypto.randomUUID(), min: 99, max: 99, value: 99,
    }, token)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [otherId])
    const denied = await request(path, { userId: otherId, roles: ['player'], permissions: ['game.play'] }, token)
    assert.equal(denied.status, 403, 'Check the caller’s permission before validating gameId')
    assert.deepEqual(denied.body, { code: 'FORBIDDEN', message: 'Forbidden' })

    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { gameId: 'bad' }, token)).status, 400)
    assert.equal((await roll()).status, 404, 'The game does not exist')

    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Roll dice')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW() + INTERVAL '1 day')
      `, [gameId, boardId])
      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [gameId, otherId])
      assert.equal((await roll()).status, 404, 'The caller cannot roll for someone else')
      await db.query('DELETE FROM public.players WHERE game_id = $1', [gameId])

      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, position, coins)
        VALUES ($1, $2, $3, 7, 12)
      `, [playerId, gameId, id])

      const upcoming = await roll()
      assert.equal(upcoming.status, 403, 'The game has not started')
      assert.equal(upcoming.body.code, 'FORBIDDEN')
      await db.query('UPDATE public.games SET starts_at = NOW(), finished_at = NOW() WHERE id = $1', [gameId])
      const finished = await roll()
      assert.equal(finished.status, 403, 'The game has finished')
      assert.equal(finished.body.code, 'FORBIDDEN')
      assert.equal(await countRolls(), initialRolls, 'Rejected requests leave no rolls')

      await db.query('UPDATE public.games SET finished_at = NULL WHERE id = $1', [gameId])
      await db.query('DELETE FROM private.user_roles WHERE user_id = $1', [id])
      assert.equal((await roll()).status, 403, 'Revocation applies immediately even to a player in an active game')
      assert.equal(await countRolls(), initialRolls, 'A denied roll leaves no record')

      await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
      assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
      assert.equal((await roll()).status, 404, 'The board has no tiles')
      assert.equal(await countRolls(), initialRolls, 'The failed move rolls back the die roll')

      await db.query("INSERT INTO public.tiles (board_id, position, kind) VALUES ($1, 17, 'bonus')", [boardId])
      const response = await roll()
      assert.equal(response.status, 200)
      const { value, position } = response.body
      assert.ok(Number.isInteger(value) && value >= 1 && value <= 3)
      assert.equal(position, 7 + value)
      assert.equal(await countRolls(), initialRolls + 1)
      const events = await db.query('SELECT id FROM public.game_events WHERE game_id = $1', [gameId])
      assert.equal(events.rows.length, 1, 'Only the successful request creates an event')
      await assertBroadcasts(db, `game:${gameId}`, await gameUpdate(gameId, token), {
        event: 'player.updated', payload: { player: { id: playerId, position, coins: 12 } },
      })
      await assertBroadcasts(db, `user:${id}`, await playerPrivateUpdate(gameId, token))
      await assertBroadcasts(db, `user:${otherId}`)

      const saved = await db.query(`
        SELECT g.turn_number, m.event_id, r.min, r.max, r.value, p.position, p.coins, t.amount,
               r.created_at <= e.created_at AND e.created_at <= m.created_at
                 AND m.created_at <= p.updated_at AS in_order
        FROM public.players AS p
        JOIN public.games AS g ON g.id = p.game_id
        JOIN public.player_movements AS m ON m.player_id = p.id
        JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
        JOIN public.game_events AS e ON e.id = m.event_id
        LEFT JOIN public.coin_transactions AS t ON t.player_id = p.id
        WHERE p.id = $1
      `, [playerId])
      assert.deepEqual(saved.rows, [{
        turn_number: 1, event_id: events.rows[0].id, min: 1, max: 3, value, position,
        coins: 12, amount: null, in_order: true,
      }])

      const [first, second] = await Promise.all([roll(), roll()])
      assert.equal(first.status, 200)
      assert.equal(second.status, 200)
      const after = await db.query(`
        SELECT g.turn_number, p.position
        FROM public.games AS g
        JOIN public.players AS p ON p.game_id = g.id
        WHERE p.id = $1
      `, [playerId])
      assert.deepEqual(after.rows, [{ turn_number: 3, position: position + first.body.value + second.body.value }])
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('roll-dice follows list-players order and rejects concurrent repeat turns', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [a, b] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      const roll = (token: string) => request(path, { gameId, playerId: a, userId: first.id, turnNumber: 0 }, token)
      await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Turns')", [boardId])
      try {
        await db.query("INSERT INTO private.user_roles VALUES ($1, 'player'), ($2, 'player')", [first.id, second.id])
        await db.query("INSERT INTO public.tiles (board_id, position, kind) VALUES ($1, 10, 'bonus')", [boardId])
        await db.query(`
          INSERT INTO public.games (id, board_id, name, starts_at)
          VALUES ($1, $2, 'Turns', '2020-01-01 12:00:00.123456+00')
        `, [gameId, boardId])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, created_at)
          VALUES ($1, $3, $4, NOW()), ($2, $3, $5, NOW())
        `, [b, a, gameId, second.id, first.id])

        const denied = await roll(second.token)
        assert.equal(denied.status, 403)
        assert.equal(denied.body.code, 'FORBIDDEN')
        await assertBroadcasts(db, `game:${gameId}`)
        await assertBroadcasts(db, `user:${second.id}`)
        const attempts = await Promise.all([roll(first.token), roll(first.token)])
        assert.deepEqual(attempts.map(r => r.status).sort(), [200, 403])
        const position = attempts.find(r => r.status === 200)!.body.position
        await assertBroadcasts(db, `game:${gameId}`, await gameUpdate(gameId, second.token), {
          event: 'player.updated', payload: { player: { id: a, position, coins: 0 } },
        })
        assert.equal((await roll(second.token)).status, 200)
        assert.equal((await roll(first.token)).status, 200)

        const game = await db.query(`
          SELECT board_id, name, turn_number, starts_at = '2020-01-01 12:00:00.123456+00' AS same_start
          FROM public.games WHERE id = $1
        `, [gameId])
        assert.deepEqual(game.rows, [{ board_id: boardId, name: 'Turns', turn_number: 3, same_start: true }])
        const moves = await db.query(`
          SELECT m.player_id FROM public.player_movements AS m
          JOIN public.game_events AS e ON e.id = m.event_id
          WHERE e.game_id = $1 ORDER BY e.created_at
        `, [gameId])
        assert.deepEqual(moves.rows.map(row => row.player_id), [a, b, a])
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
      await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Finish')", [boardId])
      try {
        await db.query(`
          INSERT INTO public.tiles (board_id, position, kind) VALUES ($1, 1, 'gift'), ($1, 5, 'bonus')
        `, [boardId])
        await db.query('INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW())', [gameId, boardId])
        for (const { id, playerId } of players) {
          await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
          await db.query(`
            INSERT INTO public.players (id, game_id, user_id, position) VALUES ($1, $2, $3, 5)
          `, [playerId, gameId, id])
        }

        const results = await Promise.all(players.map(async player => ({
          player, response: await request(path, { gameId }, player.token),
        })))
        const [{ player: winner, response: roll }, { player: other, response: denied }] = results
        assert.equal(roll.status, 200)
        assert.equal(denied.status, 403)
        assert.equal((await request(path, { gameId }, other.token)).status, 403, 'The game has ended')
        const turns = await db.query('SELECT turn_number FROM public.games WHERE id = $1', [gameId])
        assert.equal(turns.rows[0].turn_number, 1, 'Only the winning roll counts')
        assert.equal(roll.body.position, 6)
        assert.ok(roll.body.value >= 1 && roll.body.value <= 3)
        const saved = await db.query(`
          SELECT p.id, p.position, r.value
          FROM public.players AS p
          LEFT JOIN public.player_movements AS m ON m.player_id = p.id
          LEFT JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
          WHERE p.game_id = $1
          ORDER BY p.position
        `, [gameId])
        assert.deepEqual(saved.rows, [
          { id: other.playerId, position: 5, value: null },
          { id: winner.playerId, position: 6, value: roll.body.value },
        ])

        const game = await request('/functions/v1/get-game', { gameId }, other.token)
        assert.equal(game.status, 200)
        assert.ok(game.body.game.finishedAt)
        assert.equal(game.body.game.turnNumber, 1)
        await assertBroadcasts(db, `game:${gameId}`,
          { event: 'game.updated', payload: game.body },
          { event: 'player.updated', payload: { player: { id: winner.playerId, position: 6, coins: 0 } } },
        )
        await assertBroadcasts(db, `user:${winner.id}`, await playerPrivateUpdate(gameId, winner.token))
        await assertBroadcasts(db, `user:${other.id}`)
      } finally {
        await removeGame(db, gameId, boardId, first.id)
        await db.query('DELETE FROM realtime.messages WHERE topic = $1', [`user:${second.id}`])
      }
    })
  })
})

Deno.test('roll-dice applies the landing tile and records the actual coin change against the movement event', async () => {
  await withUsers(async (db, { id, token }) => {
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    for (const { kind, coins, amount } of [
      { kind: 'bonus', coins: 7, amount: 5 },
      { kind: 'penalty', coins: 7, amount: -5 },
      { kind: 'penalty', coins: 3, amount: -3 },
      { kind: 'penalty', coins: 0, amount: 0 },
    ]) {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const playerId = crypto.randomUUID()
      await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Tile effects')", [boardId])
      try {
        await db.query(`
          INSERT INTO public.tiles (board_id, position, kind)
          VALUES ($1, 8, $2), ($1, 9, $2), ($1, 10, $2)
        `, [boardId, kind])
        await db.query('INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW())', [gameId, boardId])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, position, coins)
          VALUES ($1, $2, $3, 7, $4)
        `, [playerId, gameId, id, coins])

        const response = await request(path, { gameId }, token)
        assert.equal(response.status, 200)
        const saved = await db.query(`
          SELECT p.coins, t.amount
          FROM public.players AS p
          JOIN public.player_movements AS m ON m.player_id = p.id
          LEFT JOIN public.coin_transactions AS t ON t.player_id = p.id AND t.event_id = m.event_id
          WHERE p.id = $1
        `, [playerId])
        const { position } = response.body
        assert.deepEqual(saved.rows, [{ coins: coins + amount, amount }], `${kind} with ${coins} coins`)
        await assertBroadcasts(db, `game:${gameId}`, await gameUpdate(gameId, token), {
          event: 'player.updated', payload: { player: { id: playerId, position, coins: coins + amount } },
        })
        await assertBroadcasts(db, `user:${id}`, await playerPrivateUpdate(gameId, token))
      } finally {
        await removeGame(db, gameId, boardId, id)
      }
    }
  })
})

Deno.test('roll-dice broadcasts inventory.added only to the recipient of an awarded gift', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    const { rows: catalog } = await db.query('SELECT id, kind, drop_weight FROM public.items')
    const magnet = catalog.find(item => item.kind === 'magnet')
    assert.ok(magnet)

    try {
      for (const reward of [magnet.id, null]) {
        await db.query('UPDATE public.items SET drop_weight = CASE WHEN id = $1 THEN 2 END', [reward])
        const boardId = crypto.randomUUID()
        const gameId = crypto.randomUUID()
        const playerId = crypto.randomUUID()
        await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Gifts')", [boardId])
        try {
          await db.query(`
            INSERT INTO public.tiles (board_id, position, kind)
            VALUES ($1, 1, 'gift'), ($1, 2, 'gift'), ($1, 3, 'gift')
          `, [boardId])
          await db.query('INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW())', [gameId, boardId])
          await db.query(`
            INSERT INTO public.players (id, game_id, user_id, coins) VALUES ($1, $2, $3, 7)
          `, [playerId, gameId, id])

          const response = await request(path, { gameId, userId: otherId }, token)
          assert.equal(response.status, 200)
          const { value } = response.body
          assert.deepEqual(response.body, { value, position: value })

          const movement = await db.query(`
            SELECT p.position, p.coins, m.event_id, t.amount
            FROM public.players AS p
            JOIN public.player_movements AS m ON m.player_id = p.id
            LEFT JOIN public.coin_transactions AS t ON t.player_id = p.id
            WHERE p.id = $1
          `, [playerId])
          const eventId = movement.rows[0].event_id
          assert.deepEqual(movement.rows, [{ position: value, coins: 7, event_id: eventId, amount: null }])
          await assertBroadcasts(db, `game:${gameId}`, await gameUpdate(gameId, token), {
            event: 'player.updated', payload: { player: { id: playerId, position: value, coins: 7 } },
          })
          const inventory = await db.query(`
            SELECT id, item_id, created_at FROM public.inventory WHERE player_id = $1
          `, [playerId])
          assert.deepEqual(inventory.rows.map(row => row.item_id), reward ? [reward] : [])
          const messages: BroadcastEvent[] = []
          if (reward) {
            const entry = inventory.rows[0]
            messages.push({
              event: 'inventory.added',
              payload: { item: { id: entry.id, playerId, itemId: reward, createdAt: entry.created_at.toISOString() } },
            })
          }
          messages.push(await playerPrivateUpdate(gameId, token))
          await assertBroadcasts(db, `user:${id}`, ...messages)
          await assertBroadcasts(db, `user:${otherId}`)
          const events = await db.query(`
            SELECT event_id, kind, item_id FROM public.item_events WHERE player_id = $1
          `, [playerId])
          assert.deepEqual(events.rows, reward ? [{ event_id: eventId, kind: 'add', item_id: reward }] : [])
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
