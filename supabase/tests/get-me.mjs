import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomInt, randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const { API_URL, DB_URL, PUBLISHABLE_KEY } = JSON.parse(readFileSync(0, 'utf8'))
assert.equal(new URL(API_URL).hostname, '127.0.0.1')
assert.equal(new URL(DB_URL).hostname, '127.0.0.1')

function sql(statement) {
  execFileSync('psql', [DB_URL, '-X', '-v', 'ON_ERROR_STOP=1', '-c', statement])
}

function post(path, body, token) {
  const headers = { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  return fetch(API_URL + path, { method: 'POST', headers, body: JSON.stringify(body) })
}

test('get-me requires a session and returns only the current user and live grants', async t => {
  const path = '/functions/v1/get-me'
  const unauthorized = await post(path, {})
  assert.equal(unauthorized.status, 401)
  const error = await unauthorized.json()
  assert.deepEqual(Object.keys(error).sort(), ['code', 'message'])
  assert.match(error.code, /^[A-Z_]+$/)
  assert.ok(typeof error.message === 'string' && error.message.length > 0)

  const signup = await post('/auth/v1/signup', {
    email: `${randomUUID()}@example.com`, password: randomUUID(),
  })
  assert.ok(signup.ok)
  const { user: { id }, access_token } = await signup.json()
  assert.match(id, /^[a-f0-9-]{36}$/)
  t.after(() => sql(`DELETE FROM auth.users WHERE id = '${id}'`))

  async function check(roles, permissions) {
    const response = await post(path, { id: randomUUID(), roles: ['player'] }, access_token)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { id, roles, permissions })
  }

  await check([], [])
  const peer = randomInt(5_000_000_000, 9_000_000_000)
  sql(`
    INSERT INTO auth.identities (user_id, provider_id, provider, identity_data)
      VALUES ('${id}', '${id}', 'custom:telegram', '{"sub":"${id}","custom_claims":{"id":${peer}}}');
    INSERT INTO private.user_roles VALUES ('${id}', 'player');
  `)
  await check([], [])
  sql(`INSERT INTO private.telegram_whitelist VALUES (${peer})`)
  t.after(() => sql(`DELETE FROM private.telegram_whitelist WHERE telegram_id = ${peer}`))
  await check(['player'], ['game.play'])

  sql("DELETE FROM private.role_permissions WHERE role = 'player' AND permission = 'game.play'")
  try {
    await check(['player'], [])
  } finally {
    sql("INSERT INTO private.role_permissions (role, permission) VALUES ('player', 'game.play') ON CONFLICT DO NOTHING")
  }
  await check(['player'], ['game.play'])

  sql(`DELETE FROM private.user_roles WHERE user_id = '${id}'`)
  await check([], [])
})
