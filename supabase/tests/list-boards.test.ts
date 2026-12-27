import assert from 'node:assert/strict'
import { createBoard, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/list-boards'

Deno.test('list-boards requires a session and returns full boards without game membership', async () => {
  assert.equal((await request(path, undefined)).status, 401)

  await withUsers(async (db, { token }) => {
    assert.equal((await request(path, undefined, token, 'PUT')).status, 400)

    const boardId = crypto.randomUUID()
    const otherBoardId = crypto.randomUUID()
    try {
      await createBoard(db, boardId, ['gift', 'penalty', 'bonus'])
      await createBoard(db, otherBoardId)
      const { rows } = await db.query(`
        SELECT id, name, tiles, curve FROM public.boards ORDER BY name ASC, id ASC
      `)
      const result = await request(path, undefined, token)
      assert.equal(result.status, 200)
      assert.deepEqual(result.body, { boards: rows })
    } finally {
      await db.query('DELETE FROM public.boards WHERE id IN ($1, $2)', [boardId, otherBoardId])
    }
  })
})
