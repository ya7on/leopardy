import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import test from 'node:test'
import { post, request, signUp, sql } from './local-supabase.mjs'

test('daily-roll advances only the caller once per UTC day and rolls back failed moves', async t => {
  const path = '/functions/v1/daily-roll'
  const gameId = randomUUID()
  const playerId = randomUUID()
  const otherId = randomUUID()
  const countRolls = () => Number(sql('SELECT COUNT(*) FROM public.dice_rolls'))
  const initialRolls = countRolls()

  assert.equal((await post(path, { gameId })).status, 401)
  t.after(() => sql(`
    WITH removed AS (
      DELETE FROM public.player_movements WHERE player_id IN (
        SELECT id FROM public.players WHERE game_id = '${gameId}'
      ) RETURNING dice_roll_id
    )
    DELETE FROM public.dice_rolls WHERE id IN (SELECT dice_roll_id FROM removed);
    DELETE FROM public.players WHERE game_id = '${gameId}';
    DELETE FROM public.games WHERE id = '${gameId}';
    DELETE FROM auth.users WHERE id = '${otherId}';
  `))
  const { id, access_token } = await signUp(t)
  const roll = () => post(path, { gameId, userId: otherId, min: 99, max: 99, value: 99 }, access_token)
  for (const body of [{}, { gameId: 'bad' }, { gameId: [gameId] }]) {
    const invalid = await post(path, body, access_token)
    assert.equal(invalid.status, 400)
    assert.deepEqual(await invalid.json(), { code: 'BAD_REQUEST', message: 'Bad request' })
  }

  sql(`
    INSERT INTO public.games (id, starts_at) VALUES ('${gameId}', NOW() - INTERVAL '1 hour');
    INSERT INTO auth.users (id) VALUES ('${otherId}');
    INSERT INTO public.players (game_id, user_id) VALUES ('${gameId}', '${otherId}');
  `)
  const missing = await roll()
  assert.equal(missing.status, 404, 'The caller cannot roll for someone else')
  assert.deepEqual(await missing.json(), { code: 'NOT_FOUND', message: 'Not found' })

  sql(`
    INSERT INTO public.players (id, game_id, user_id, position, coins, updated_at)
    VALUES ('${playerId}', '${gameId}', '${id}', 7, 12, NOW() - INTERVAL '1 day');
    UPDATE public.games SET starts_at = NOW() + INTERVAL '1 day' WHERE id = '${gameId}';
  `)
  assert.equal((await roll()).status, 404, 'Games cannot be played before the start')
  sql(`UPDATE public.games SET starts_at = NOW(), finished_at = NOW() WHERE id = '${gameId}'`)
  assert.equal((await roll()).status, 404, 'Finished games cannot be played')
  assert.equal(countRolls(), initialRolls)

  // Force the last write to fail after both inserts.
  sql(`
    UPDATE public.games SET finished_at = NULL WHERE id = '${gameId}';
    UPDATE public.players SET position = 2147483647 WHERE id = '${playerId}';
  `)
  assert.equal((await roll()).status, 500)
  assert.equal(countRolls(), initialRolls, 'A failed position update leaves no roll')
  assert.equal(sql(`SELECT COUNT(*) FROM public.player_movements WHERE player_id = '${playerId}'`), '0')
  sql(`UPDATE public.players SET position = 7 WHERE id = '${playerId}'`)

  const wrongMethod = await request('PUT', path, { gameId }, access_token)
  assert.equal(wrongMethod.status, 400)
  assert.deepEqual(await wrongMethod.json(), { code: 'BAD_REQUEST', message: 'Bad request' })
  assert.equal(countRolls(), initialRolls, 'A rejected method does not consume the daily roll')

  const responses = await Promise.all([roll(), roll()])
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 500])
  for (const response of responses) {
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  }
  const failure = await responses.find(r => r.status === 500).json()
  assert.deepEqual(failure, { code: 'INTERNAL_ERROR', message: 'Internal server error' })
  const result = await responses.find(r => r.status === 200).json()
  const { value, position } = result
  assert.ok(Number.isInteger(value) && value >= 1 && value <= 3)
  assert.deepEqual(result, { value, position: 7 + value })
  assert.equal(countRolls(), initialRolls + 1, 'The losing request leaves no roll')
  assert.equal(sql(`
    SELECT r.min, r.max, r.value, p.position, p.coins, p.updated_at = m.created_at, m.created_at = r.created_at
    FROM public.players AS p
    JOIN public.player_movements AS m ON m.player_id = p.id
    JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
    WHERE p.id = '${playerId}'
  `), `1|3|${value}|${position}|12|t|t`)
  assert.equal(sql(`SELECT position FROM public.players WHERE user_id = '${otherId}'`), '0')
})
