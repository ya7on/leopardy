import assert from 'node:assert/strict'
import test from 'node:test'
import { post, signUp, sql } from './local-supabase.mjs'

test('get-me requires a session and returns only the signed-in user’s current grants', async t => {
  const path = '/functions/v1/get-me'
  const unauthorized = await post(path, {})
  assert.equal(unauthorized.status, 401)
  const error = await unauthorized.json()
  assert.deepEqual(Object.keys(error).sort(), ['code', 'message'])
  assert.match(error.code, /^[A-Z_]+$/)
  assert.ok(typeof error.message === 'string' && error.message.length > 0)

  const { id, access_token } = await signUp(t)
  const other = await signUp(t)
  sql(`INSERT INTO private.user_roles VALUES ('${other.id}', 'player')`)

  async function check(roles, permissions) {
    const response = await post(path, { id: other.id, userId: other.id, roles: ['player'] }, access_token)
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('Cache-Control'), 'no-store')
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
    assert.deepEqual(await response.json(), { id, roles, permissions })
  }

  await check([], [])
  sql(`INSERT INTO private.user_roles VALUES ('${id}', 'player')`)
  await check(['player'], ['game.play'])

  sql(`DELETE FROM private.user_roles WHERE user_id = '${id}'`)
  await check([], [])
})
