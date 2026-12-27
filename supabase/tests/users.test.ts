import assert from 'node:assert/strict'
import * as users from '../functions/_shared/repo/users.ts'
import { withUsers } from './local-supabase.ts'

Deno.test('users.list filters by ID and excludes deleted accounts with or without a filter', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.query("UPDATE auth.users SET created_at = '2020-01-01' WHERE id = $1", [otherId])
    const first = { id: otherId, display_name: 'Max' }
    const second = { id, display_name: 'Leo' }
    const ids = [id, otherId, id]
    const all = await users.list(db)
    assert.deepEqual(all.filter(user => ids.includes(user.id)), [first, second])
    assert.deepEqual(await users.list(db, { ids }), [first, second])
    assert.deepEqual(await users.list(db, { ids: [id] }), [second])
    assert.deepEqual(await users.list(db, { ids: [] }), [])

    await db.query('UPDATE auth.users SET deleted_at = NOW() WHERE id = $1', [otherId])
    const remaining = await users.list(db)
    assert.deepEqual(remaining.filter(user => ids.includes(user.id)), [second])
    assert.deepEqual(await users.list(db, { ids }), [second])
  })
})
