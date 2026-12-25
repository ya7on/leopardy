import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

Deno.test('Auth keeps only the username after signup and profile changes', async () => {
  await withUsers(async (_db, { token }) => {
    const path = '/auth/v1/user'
    const initial = await request(path, undefined, token, 'GET')
    assert.equal(initial.status, 200)
    assert.deepEqual(initial.body.user_metadata, { username: 'Leo' })

    const update = await request(path, { data: { username: 'Лео', extra: true } }, token, 'PUT')
    assert.equal(update.status, 200)
    const profile = await request(path, undefined, token, 'GET')
    assert.equal(profile.status, 200)
    assert.deepEqual(profile.body.user_metadata, { username: 'Лео' })
  })
})
