import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

Deno.test('password sign-in rejects an incorrect password and opens a session for the account', async () => {
  await withUsers(async (_db, { id, email, password }) => {
    const path = '/auth/v1/token?grant_type=password'
    const denied = await request(path, { email, password: 'incorrect' })
    assert.equal(denied.status, 400)
    assert.equal(denied.body.error_code, 'invalid_credentials')

    const session = await request(path, { email, password })
    assert.equal(session.status, 200)
    const { access_token: token, user } = session.body
    assert.ok(token)
    assert.equal(user.id, id)
    assert.equal(user.email, email)
    const profile = await request('/auth/v1/user', undefined, token, 'GET')
    assert.equal(profile.status, 200)
    assert.equal(profile.body.id, id)

    const logout = await request('/auth/v1/logout?scope=local', {}, token)
    assert.equal(logout.status, 204)
  })
})
