import assert from 'node:assert/strict'
import * as rbac from '../functions/_shared/repo/rbac.ts'
import { withUsers } from './local-supabase.ts'

Deno.test('board and item permissions apply independently to admins', async () => {
  await withUsers(async (db, { id }) => {
    const board = { userId: id, permission: 'board.manage' } as const
    const item = { userId: id, permission: 'item.manage' } as const
    assert.equal(await rbac.hasPermission(db, board), false)
    assert.equal(await rbac.hasPermission(db, item), false)

    await db.query("INSERT INTO private.user_roles VALUES ($1, 'admin')", [id])
    const rollback = new Error('Roll back the test grant change')
    await assert.rejects(db.transaction(async tx => {
      await tx.query("DELETE FROM private.role_permissions WHERE role = 'admin' AND permission = 'board.manage'")
      assert.equal(await rbac.hasPermission(tx, board), false)
      assert.equal(await rbac.hasPermission(tx, item), true)
      throw rollback
    }), error => error === rollback)
    assert.equal(await rbac.hasPermission(db, board), true)
  })
})
