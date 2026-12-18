import assert from 'node:assert/strict'
import * as rbac from '../functions/_shared/repo/rbac.ts'
import { withUsers } from './local-supabase.ts'

Deno.test('a player role without game.play does not grant access', async () => {
  await withUsers(async (db, { id }) => {
    await db.query('BEGIN')
    try {
      await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
      const input = { userId: id, permission: 'game.play' } as const
      assert.equal(await rbac.hasPermission(db, input), true)
      await db.query("DELETE FROM private.role_permissions WHERE role = 'player' AND permission = 'game.play'")
      assert.equal(await rbac.hasPermission(db, input), false)
    } finally {
      await db.query('ROLLBACK')
    }
  })
})
