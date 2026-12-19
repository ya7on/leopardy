import assert from 'node:assert/strict'
import * as rbac from '../functions/_shared/repo/rbac.ts'
import { withUsers } from './local-supabase.ts'

Deno.test('game.read and game.play can be revoked independently', async () => {
  await withUsers(async (db, { id }) => {
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    const read = { userId: id, permission: 'game.read' } as const
    const play = { userId: id, permission: 'game.play' } as const
    const rollback = new Error('Roll back the test grant change')
    for (const [revoked, retained] of [[read, play], [play, read]]) {
      await assert.rejects(db.transaction(async tx => {
        await tx.query("DELETE FROM private.role_permissions WHERE role = 'player' AND permission = $1", [revoked.permission])
        assert.equal(await rbac.hasPermission(tx, revoked), false)
        assert.equal(await rbac.hasPermission(tx, retained), true)
        throw rollback
      }), error => error === rollback)
      assert.equal(await rbac.hasPermission(db, revoked), true)
    }
  })
})
