import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

Deno.test('daily-roll enforces game.play and game activity and advances only the caller once per day', async () => {
  const path = '/functions/v1/daily-roll'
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

    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Daily roll')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW() + INTERVAL '1 day')
      `, [gameId, boardId])
      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [gameId, otherId])
      assert.equal((await roll()).status, 404, 'The caller cannot roll for someone else')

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
      const responses = await Promise.all([roll(), roll()])
      responses.sort((a, b) => a.status - b.status)
      assert.deepEqual(responses.map(r => r.status), [200, 500])
      const { value, position } = responses[0].body
      assert.ok(Number.isInteger(value) && value >= 1 && value <= 3)
      assert.equal(position, 7 + value)
      assert.equal(await countRolls(), initialRolls + 1, 'The losing request leaves no roll')
      const events = await db.query('SELECT id FROM public.game_events WHERE game_id = $1', [gameId])
      assert.equal(events.rows.length, 1, 'Only the successful request creates an event')

      const saved = await db.query(`
        SELECT m.event_id, r.min, r.max, r.value, p.position, p.coins,
               r.created_at <= e.created_at AND e.created_at <= m.created_at
                 AND m.created_at <= p.updated_at AS in_order
        FROM public.players AS p
        JOIN public.player_movements AS m ON m.player_id = p.id
        JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
        JOIN public.game_events AS e ON e.id = m.event_id
        WHERE p.id = $1
      `, [playerId])
      assert.deepEqual(saved.rows, [{
        event_id: events.rows[0].id, min: 1, max: 3, value, position, coins: 12, in_order: true,
      }])
      const other = await db.query('SELECT position FROM public.players WHERE user_id = $1', [otherId])
      assert.deepEqual(other.rows, [{ position: 0 }])
    } finally {
      await db.query(`
        WITH removed AS (
          DELETE FROM public.player_movements WHERE player_id IN (
            SELECT id FROM public.players WHERE game_id = $1
          ) RETURNING dice_roll_id
        )
        DELETE FROM public.dice_rolls WHERE id IN (SELECT dice_roll_id FROM removed)
      `, [gameId])
      await db.query('DELETE FROM public.game_events WHERE game_id = $1', [gameId])
      await db.query('DELETE FROM public.players WHERE game_id = $1', [gameId])
      await db.query('DELETE FROM public.games WHERE id = $1', [gameId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
