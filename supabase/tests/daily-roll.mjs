import assert from 'node:assert/strict'
import { randomInt, randomUUID } from 'node:crypto'
import test from 'node:test'
import { post, signUp, sql } from './local-supabase.mjs'

test('daily-roll advances only the caller once per UTC day and rolls back failed moves', async t => {
  const path = '/functions/v1/daily-roll'
  const gameId = randomUUID()
  const playerId = randomUUID()
  const otherId = randomUUID()
  const peerId = randomInt(10_000_000_000, 20_000_000_000)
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
    DELETE FROM private.telegram_whitelist WHERE telegram_id = ${peerId};
  `))
  const { id, access_token } = await signUp(t)
  const roll = () => post(path, { gameId, userId: otherId, value: 99 }, access_token)
  assert.equal((await post(path, { gameId: 'bad' }, access_token)).status, 400)

  sql(`
    INSERT INTO auth.identities (user_id, provider_id, provider, identity_data)
    VALUES ('${id}', '${id}', 'custom:telegram', '{"sub":"${id}","custom_claims":{"id":${peerId}}}');
    INSERT INTO private.user_roles VALUES ('${id}', 'player');
    INSERT INTO public.games (id, starts_at) VALUES ('${gameId}', NOW() - INTERVAL '1 hour');
    INSERT INTO auth.users (id) VALUES ('${otherId}');
    INSERT INTO public.players (game_id, user_id) VALUES ('${gameId}', '${otherId}');
  `)
  assert.equal((await roll()).status, 403, 'Permission alone does not grant tournament access')
  sql(`
    INSERT INTO private.telegram_whitelist VALUES (${peerId});
    DELETE FROM private.user_roles WHERE user_id = '${id}';
  `)
  assert.equal((await roll()).status, 403, 'Tournament access alone does not grant game.play')
  sql(`INSERT INTO private.user_roles VALUES ('${id}', 'player')`)
  assert.equal((await roll()).status, 404, 'The caller cannot roll for someone else')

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

  const responses = await Promise.all([roll(), roll()])
  assert.deepEqual(responses.map(r => r.status).sort(), [200, 409])
  const conflict = await responses.find(r => r.status === 409).json()
  assert.equal(conflict.code, 'ALREADY_ROLLED')
  const { value, position } = await responses.find(r => r.status === 200).json()
  assert.ok(Number.isInteger(value) && value >= 1 && value <= 6)
  assert.equal(position, 7 + value)
  assert.equal(countRolls(), initialRolls + 1, 'The losing request leaves no roll')
  assert.equal(sql(`
    SELECT r.value, p.position, p.coins, p.updated_at = m.created_at
    FROM public.players AS p
    JOIN public.player_movements AS m ON m.player_id = p.id
    JOIN public.dice_rolls AS r ON r.id = m.dice_roll_id
    WHERE p.id = '${playerId}'
  `), `${value}|${position}|12|t`)
  assert.equal(sql(`SELECT position FROM public.players WHERE user_id = '${otherId}'`), '0')
})
