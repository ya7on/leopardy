import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

Deno.test('get-me requires a session and returns only the signed-in user’s current grants', async () => {
  const path = '/functions/v1/get-me'
  const { status, body: error } = await request(path, {})
  assert.equal(status, 401)
  assert.deepEqual(Object.keys(error).sort(), ['code', 'message'])
  assert.match(error.code, /^[A-Z_]+$/)
  assert.ok(typeof error.message === 'string' && error.message.length > 0)

  await withUsers(async (db, { id, token, otherId }) => {
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'admin')", [otherId])

    async function check(roles: string[], permissions: string[]) {
      const response = await request(path, {
        id: otherId, userId: otherId, roles: ['admin'], permissions: ['board.manage'],
      }, token)
      assert.equal(response.status, 200)
      assert.equal(response.headers.get('Cache-Control'), 'no-store')
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
      assert.deepEqual(response.body, { id, roles, permissions })
    }

    await check([], [])
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'admin')", [id])
    await check(['admin'], ['board.manage', 'item.manage'])

    await db.query('DELETE FROM private.user_roles WHERE user_id = $1', [id])
    await check([], [])
  })
})
