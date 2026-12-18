import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

Deno.test('daily-roll advances only the caller once per UTC day and rolls back failed moves', async () => {
  const path = '/functions/v1/daily-roll'
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    async function countRolls() {
      const { rows } = await db.query<{ count: number }>('SELECT COUNT(*)::INTEGER AS count FROM public.dice_rolls')
      return rows[0].count
    }
    const initialRolls = await countRolls()
    const roll = () => request(path, { gameId, userId: otherId, min: 99, max: 99, value: 99 }, token)
    for (const body of [{}, { gameId: 'bad' }, { gameId: [gameId] }]) {
      const invalid = await request(path, body, token)
      assert.equal(invalid.status, 400)
      assert.deepEqual(invalid.body, { code: 'BAD_REQUEST', message: 'Bad request' })
    }

    await db.query('INSERT INTO public.games (id, starts_at) VALUES ($1, NOW())', [gameId])
    try {
      await db.query('INSERT INTO public.players (game_id, user_id) VALUES ($1, $2)', [gameId, otherId])
      const missing = await roll()
      assert.equal(missing.status, 404, 'The caller cannot roll for someone else')
      assert.deepEqual(missing.body, { code: 'NOT_FOUND', message: 'Not found' })

      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, position, coins, updated_at)
        VALUES ($1, $2, $3, 7, 12, NOW() - INTERVAL '1 day')
      `, [playerId, gameId, id])
      await db.query("UPDATE public.games SET starts_at = NOW() + INTERVAL '1 day' WHERE id = $1", [gameId])
      assert.equal((await roll()).status, 404, 'Games cannot be played before the start')
      await db.query('UPDATE public.games SET starts_at = NOW(), finished_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await roll()).status, 404, 'Finished games cannot be played')
      assert.equal(await countRolls(), initialRolls)

      // Force the last write to fail after both inserts.
      await db.query('UPDATE public.games SET finished_at = NULL WHERE id = $1', [gameId])
      await db.query('UPDATE public.players SET position = 2147483647 WHERE id = $1', [playerId])
      assert.equal((await roll()).status, 500)
      assert.equal(await countRolls(), initialRolls, 'A failed position update leaves no roll')
      const movements = await db.query('SELECT id FROM public.player_movements WHERE player_id = $1', [playerId])
      assert.deepEqual(movements.rows, [])
      await db.query('UPDATE public.players SET position = 7 WHERE id = $1', [playerId])

      const wrongMethod = await request(path, { gameId }, token, 'PUT')
      assert.equal(wrongMethod.status, 400)
      assert.deepEqual(wrongMethod.body, { code: 'BAD_REQUEST', message: 'Bad request' })
      assert.equal(await countRolls(), initialRolls, 'A rejected method does not consume the daily roll')

      const responses = await Promise.all([roll(), roll()])
      responses.sort((a, b) => a.status - b.status)
      assert.deepEqual(responses.map(r => r.status), [200, 500])
      for (const response of responses) {
        assert.equal(response.headers.get('Cache-Control'), 'no-store')
        assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
      }
      const [success, failure] = responses
      assert.deepEqual(failure.body, { code: 'INTERNAL_ERROR', message: 'Internal server error' })
      const result = success.body
      const { value, position } = result
      assert.ok(Number.isInteger(value) && value >= 1 && value <= 3)
      assert.deepEqual(result, { value, position: 7 + value })
      assert.equal(await countRolls(), initialRolls + 1, 'The losing request leaves no roll')
      const saved = await db.query(`
        SELECT r.min, r.max, r.value, p.position, p.coins,
          p.updated_at = m.created_at AND m.created_at = r.created_at AS same_time
        FROM public.players AS p
        JOIN public.player_movements AS m ON m.player_id = p.id
        JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
        WHERE p.id = $1
      `, [playerId])
      assert.deepEqual(saved.rows, [{ min: 1, max: 3, value, position, coins: 12, same_time: true }])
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
      await db.query('DELETE FROM public.players WHERE game_id = $1', [gameId])
      await db.query('DELETE FROM public.games WHERE id = $1', [gameId])
    }
  })
})
