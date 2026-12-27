import assert from 'node:assert/strict'
import { getDatabase } from '../functions/_shared/db.ts'
import { request, withUsers } from './local-supabase.ts'

Deno.test('An anonymous user can sign in with a display name and list games', async () => {
  const displayName = 'Лео_7'
  const signup = await request('/auth/v1/signup', { data: { display_name: displayName } })
  assert.equal(signup.status, 200)
  const { user, access_token: token } = signup.body
  try {
    assert.equal(user.is_anonymous, true)
    assert.equal(user.user_metadata.display_name, displayName)
    const games = await request('/functions/v1/list-games', {}, token)
    assert.equal(games.status, 200)
    assert.deepEqual(games.body, { games: [] })
  } finally {
    await getDatabase().query('DELETE FROM auth.users WHERE id = $1', [user.id])
  }
})

Deno.test('Auth keeps only the display name after signup and profile changes', async () => {
  await withUsers(async (_db, { token }) => {
    const path = '/auth/v1/user'
    const initial = await request(path, undefined, token, 'GET')
    assert.equal(initial.status, 200)
    assert.deepEqual(initial.body.user_metadata, { display_name: 'Leo' })

    const update = await request(path, { data: { display_name: 'Лео', extra: true } }, token, 'PUT')
    assert.equal(update.status, 200)
    const profile = await request(path, undefined, token, 'GET')
    assert.equal(profile.status, 200)
    assert.deepEqual(profile.body.user_metadata, { display_name: 'Лео' })
  })
})
