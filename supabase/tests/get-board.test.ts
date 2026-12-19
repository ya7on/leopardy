import assert from 'node:assert/strict'
import { request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/get-board'

Deno.test('get-board requires game.play and returns ordered tiles without game membership', async () => {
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

    const board = { id: boardId, name: 'Get board' }
    await db.query(`
      INSERT INTO public.boards (id, name) VALUES ($1, $2), ($3, 'Other board')
    `, [boardId, board.name, otherBoardId])
    try {
      const empty = await get()
      assert.equal(empty.status, 200)
      assert.deepEqual(empty.body, { board, tiles: [] })

      const giftId = crypto.randomUUID()
      const penaltyId = crypto.randomUUID()
      await db.query(`
        INSERT INTO public.tiles (id, board_id, position, kind) VALUES
          ($1, $3, 10, 'gift'),
          ($2, $3, -1, 'penalty'),
          (DEFAULT, $4, 10, 'bonus')
      `, [giftId, penaltyId, boardId, otherBoardId])
      const result = await get()
      assert.equal(result.status, 200)
      assert.deepEqual(result.body, {
        board,
        tiles: [
          { id: penaltyId, position: -1, kind: 'penalty' },
          { id: giftId, position: 10, kind: 'gift' },
        ],
      })
    } finally {
      await db.query('DELETE FROM public.tiles WHERE board_id IN ($1, $2)', [boardId, otherBoardId])
      await db.query('DELETE FROM public.boards WHERE id IN ($1, $2)', [boardId, otherBoardId])
    }
  })
})
