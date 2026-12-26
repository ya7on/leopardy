import assert from 'node:assert/strict'
import { request } from './local-supabase.ts'

Deno.test('the local account requires its password, has admin permissions and can list its seeded game', async () => {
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
    assert.deepEqual(me.body, {
      id: user.id, roles: ['admin'], permissions: ['board.manage', 'item.manage'],
    })

    const list = await request('/functions/v1/list-games', undefined, token)
    assert.equal(list.status, 200)
    const seeded = list.body.games.filter(
      (game: { id: string }) => game.id === 'c567539d-2fba-42e2-ba78-486ed9c1ac6c',
    )
    assert.equal(seeded.length, 1)
    assert.equal(seeded[0].createdBy, user.id)
    assert.equal(seeded[0].joinCode, 'TEST23')
    assert.equal(seeded[0].name, 'Тестовая игра')
  } finally {
    const logout = await request('/auth/v1/logout?scope=local', {}, token)
    assert.equal(logout.status, 204)
  }
})
