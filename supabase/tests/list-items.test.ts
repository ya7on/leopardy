import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-items'

Deno.test('list-items requires game.play and returns the shared catalog without game membership', async () => {
  assert.equal((await request(path, undefined)).status, 401)

  await withUsers(async (db, { id, token }) => {
    const list = () => request(path, undefined, token)
    assert.equal((await list()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, undefined, token, 'PUT')).status, 400)

    const { rows } = await db.query(`
      SELECT id, kind, target_mode AS "targetMode", price FROM public.items ORDER BY kind ASC
    `)
    assert.ok(rows.some(item => item.price === null))
    const result = await list()
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { items: rows })
  })
})
