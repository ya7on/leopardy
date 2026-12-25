import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-users-by-ids'

Deno.test('list-users-by-ids requires game.play and accepts up to 100 UUIDs before deduplication', async () => {
  assert.equal((await request(path, { userIds: [] })).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const list = (userIds: string[]) => request(path, { userIds }, token)
    assert.equal((await list([])).status, 403)
    assert.equal((await list([otherId])).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { userIds: [] }, token, 'PUT')).status, 400)
    assert.equal((await request(path, {}, token)).status, 400)
    assert.equal((await request(path, { userIds: id }, token)).status, 400)
    assert.equal((await list(Array(101).fill(otherId))).status, 400)

    const empty = await list([])
    assert.equal(empty.status, 200)
    assert.deepEqual(empty.body, { users: [] })

    const result = await list(Array(100).fill(otherId))
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, { users: [{ id: otherId, username: 'Max' }] })
  })
})

Deno.test('list-users-by-ids returns public fields in creation order without game membership', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    await db.query("UPDATE auth.users SET created_at = '2020-01-01T00:00:00Z' WHERE id = $1", [otherId])
    const missing = crypto.randomUUID()
    const list = (userIds: string[]) => request(path, { userIds }, token)
    const result = await list([id, missing, otherId, otherId.toUpperCase()])
    assert.equal(result.status, 200)
    assert.deepEqual(result.body, {
      users: [{ id: otherId, username: 'Max' }, { id, username: 'Leo' }],
    })

    await db.query(`
      UPDATE auth.users SET created_at = NOW(), raw_user_meta_data = $3 WHERE id IN ($1, $2)
    `, [id, otherId, { username: 'Leo' }])
    const ids = [id, otherId].sort()
    const sameName = await list([ids[1], ids[0]])
    assert.deepEqual(sameName.body, { users: ids.map(id => ({ id, username: 'Leo' })) })

    await db.query('UPDATE auth.users SET deleted_at = NOW() WHERE id = $1', [otherId])
    const absent = await list([otherId, missing])
    assert.equal(absent.status, 200)
    assert.deepEqual(absent.body, { users: [] })
  })
})
