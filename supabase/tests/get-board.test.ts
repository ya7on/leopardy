import assert from 'node:assert/strict'
import { createBoard, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/get-board'

Deno.test('get-board requires game.play and returns ordered tiles and curve points without game membership', async () => {
  const boardId = crypto.randomUUID()
  const otherBoardId = crypto.randomUUID()
  assert.equal((await request(path, { boardId })).status, 401)

  await withUsers(async (db, { id, token }) => {
    const get = () => request(path, { boardId }, token)
    assert.equal((await get()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { boardId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, undefined, token)).status, 400)
    assert.equal((await request(path, { boardId: 'bad' }, token)).status, 400)
    const missing = await get()
    assert.equal(missing.status, 404)
    assert.equal(missing.body.code, 'NOT_FOUND')

    const board = await createBoard(db, boardId, ['gift', 'penalty', 'bonus'])
    try {
      await createBoard(db, otherBoardId)
      const result = await get()
      assert.equal(result.status, 200)
      assert.deepEqual(result.body, { board })
    } finally {
      await db.query('DELETE FROM public.boards WHERE id IN ($1, $2)', [boardId, otherBoardId])
    }
  })
})
