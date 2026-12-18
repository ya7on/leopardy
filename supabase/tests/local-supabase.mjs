import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'

const { API_URL, DB_URL, PUBLISHABLE_KEY } = JSON.parse(readFileSync(0, 'utf8'))
assert.equal(new URL(API_URL).hostname, '127.0.0.1')
assert.equal(new URL(DB_URL).hostname, '127.0.0.1')

export function sql(statement) {
  return execFileSync('psql', [DB_URL, '-XAtq', '-v', 'ON_ERROR_STOP=1', '-c', statement], {
    encoding: 'utf8',
  }).trim()
}

export function post(path, body, token) {
  return request('POST', path, body, token)
}

export function request(method, path, body, token) {
  const headers = { apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' }
  if (token) headers.Authorization = `Bearer ${token}`
  return fetch(API_URL + path, {
    method, redirect: 'error', headers, body: JSON.stringify(body),
  })
}

export async function signUp(t) {
  const signup = await post('/auth/v1/signup', {
    email: `${randomUUID()}@example.com`, password: randomUUID(),
  })
  assert.ok(signup.ok)
  const { user: { id }, access_token } = await signup.json()
  assert.match(id, /^[a-f0-9-]{36}$/)
  t.after(() => sql(`DELETE FROM auth.users WHERE id = '${id}'`))
  return { id, access_token }
}
