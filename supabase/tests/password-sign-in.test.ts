import assert from 'node:assert/strict'
import { request } from './local-supabase.ts'

Deno.test('the local email fixture requires its password and has player access', async () => {
  const path = '/auth/v1/token?grant_type=password'
  const email = 'admin@example.test'
  const denied = await request(path, { email, password: 'incorrect' })
  assert.equal(denied.status, 400)
  assert.equal(denied.body.error_code, 'invalid_credentials')

  const session = await request(path, { email, password: 'pass' })
  assert.equal(session.status, 200)
  const { access_token: token, user } = session.body
  assert.ok(token)
  try {
    assert.equal(user.email, email)
    const profile = await request('/auth/v1/user', undefined, token, 'GET')
    assert.equal(profile.status, 200)
    assert.equal(profile.body.id, user.id)

    const me = await request('/functions/v1/get-me', {}, token)
    assert.equal(me.status, 200)
    assert.deepEqual(me.body, { id: user.id, roles: ['player'], permissions: ['game.play', 'game.read'] })
  } finally {
    const logout = await request('/auth/v1/logout?scope=local', {}, token)
    assert.equal(logout.status, 204)
  }
})
