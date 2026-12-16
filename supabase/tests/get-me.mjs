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
  assert.equal((await post(path, {})).status, 401)

  const signup = await post('/auth/v1/signup', {
    email: `${randomUUID()}@example.com`, password: randomUUID(),
  })
  assert.ok(signup.ok)
  const { user: { id }, access_token } = await signup.json()
  assert.match(id, /^[a-f0-9-]{36}$/)
  t.after(() => sql(`delete from auth.users where id = '${id}'`))

  async function check(roles, permissions) {
    const response = await post(path, { id: randomUUID(), roles: ['player'] }, access_token)
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { id, roles, permissions })
  }

  await check([], [])
  const peer = randomInt(5_000_000_000, 9_000_000_000)
  sql(`
    insert into auth.identities (user_id, provider_id, provider, identity_data)
      values ('${id}', '${id}', 'custom:telegram', '{"sub":"${id}","custom_claims":{"id":${peer}}}');
    insert into private.user_roles values ('${id}', 'player');
  `)
  await check([], [])
  sql(`insert into private.telegram_whitelist values (${peer})`)
  t.after(() => sql(`delete from private.telegram_whitelist where telegram_id = ${peer}`))
  await check(['player'], ['game.play'])
  sql(`delete from private.user_roles where user_id = '${id}'`)
  await check([], [])
})
