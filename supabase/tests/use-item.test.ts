import assert from 'node:assert/strict'
import * as inventory from '../functions/_shared/repo/inventory.ts'
import * as realtime from '../functions/_shared/repo/realtime.ts'
import { assertBroadcasts, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/use-item'

Deno.test('use-item requires access, an active game, the current turn and a copy in this game', async () => {
  const gameId = crypto.randomUUID()
  const inventoryItemId = crypto.randomUUID()
  const target = { mode: 'self' }
  const body = { gameId, inventoryItemId, target }
  assert.equal((await request(path, body)).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const otherGameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const otherPlayerId = crypto.randomUUID()
    const secondGamePlayerId = crypto.randomUUID()
    const otherCopy = crypto.randomUUID()
    const secondGameCopy = crypto.randomUUID()
    const use = (copy: string = inventoryItemId) => request(path, {
      gameId, inventoryItemId: copy, target, userId: otherId, playerId: otherPlayerId,
    }, token)
    assert.equal((await use()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, body, token, 'PUT')).status, 400)
    assert.equal((await request(path, { gameId: 'bad', inventoryItemId, target }, token)).status, 400)
    assert.equal((await request(path, { gameId, target }, token)).status, 400)
    assert.equal((await use('bad')).status, 400)
    for (const invalid of [
      undefined, null, {}, { mode: 'unknown' }, { mode: 'self', playerId },
      { mode: 'other_player' }, { mode: 'other_player', playerId: 'bad' },
    ]) {
      assert.equal((await request(path, { ...body, target: invalid }, token)).status, 400)
    }
    assert.equal((await use()).status, 404)

    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by) VALUES ($1, $3, $4), ($2, $3, $5)
      `, [gameId, otherGameId, boardId, otherId, id])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3), ($4, $5, $6)
      `, [otherPlayerId, gameId, otherId, secondGamePlayerId, otherGameId, id])
      assert.equal((await use()).status, 404, 'The caller is not a player in this game')
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, created_at) VALUES ($1, $2, $3, '2020-01-01')
      `, [playerId, gameId, id])
      const { rows: [banana] } = await db.query("SELECT id FROM public.items WHERE kind = 'banana'")
      await db.query(`
        INSERT INTO public.inventory (id, player_id, item_id) VALUES ($1, $2, $7), ($3, $4, $7), ($5, $6, $7)
      `, [inventoryItemId, playerId, otherCopy, otherPlayerId, secondGameCopy, secondGamePlayerId, banana.id])

      assert.equal((await use()).status, 403, 'The game has not started')
      await db.query('UPDATE public.games SET started_at = NOW(), finished_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await use()).status, 403, 'The game has finished')
      await db.query('UPDATE public.games SET finished_at = NULL, turn_number = 1 WHERE id = $1', [gameId])
      assert.equal((await use()).status, 403, 'Another player has the turn')
      await db.query('UPDATE public.games SET turn_number = 2 WHERE id = $1', [gameId])
      const missing = await use(crypto.randomUUID())
      assert.equal(missing.status, 404)
      for (const copy of [otherCopy, secondGameCopy, banana.id]) {
        const response = await use(copy)
        assert.equal(response.status, 404)
        assert.deepEqual(response.body, missing.body)
      }
      const copies = await db.query('SELECT id FROM public.inventory WHERE player_id IN ($1, $2, $3)', [
        playerId, otherPlayerId, secondGamePlayerId,
      ])
      assert.deepEqual(copies.rows.map(row => row.id).sort(), [inventoryItemId, otherCopy, secondGameCopy].sort())
      await assertBroadcasts(db, `game:${gameId}`)
      await assertBroadcasts(db, `user:${id}`)
      await assertBroadcasts(db, `user:${otherId}`)
    } finally {
      await db.query('DELETE FROM public.inventory WHERE player_id = $1', [secondGamePlayerId])
      await db.query('DELETE FROM public.players WHERE game_id = $1', [otherGameId])
      await db.query('DELETE FROM public.games WHERE id = $1', [otherGameId])
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('a rollback restores the copy and cancels inventory.removed', async () => {
  await withUsers(async (db, { id }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, started_at) VALUES ($1, $2, $3, NOW())
      `, [gameId, boardId, id])
      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      const { rows: [banana] } = await db.query("SELECT id FROM public.items WHERE kind = 'banana'")
      const copy = await inventory.create(db, { playerId, itemId: banana.id })
      const rollback = new Error('Roll back the removal')
      await assert.rejects(db.transaction(async tx => {
        const removed = await inventory.remove(tx, { playerId, inventoryItemId: copy.id })
        await realtime.sendGame(tx, {
          gameId, event: 'inventory.removed', payload: { inventoryItemId: removed.id, playerId },
        })
        assert.deepEqual(await inventory.listByPlayerId(tx, { playerId }), [])
        throw rollback
      }), error => error === rollback)
      assert.deepEqual(await inventory.listByPlayerId(db, { playerId }), [copy])
      await assertBroadcasts(db, `game:${gameId}`)
      await assertBroadcasts(db, `user:${id}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

for (const kind of ['banana', 'magnet']) {
  Deno.test(`use-item removes the selected ${kind} once and broadcasts the copy and player IDs to the game`, async () => {
    await withUsers(async (db, { id, token, otherId }) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const playerId = crypto.randomUUID()
      const inventoryItemId = crypto.randomUUID()
      const remainingId = crypto.randomUUID()
      const { rows: [item] } = await db.query('SELECT id FROM public.items WHERE kind = $1', [kind])
      await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, started_at) VALUES ($1, $2, $3, NOW())
        `, [gameId, boardId, id])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, position, coins) VALUES ($1, $2, $3, 1, 5)
        `, [playerId, gameId, id])
        await db.query(`
          INSERT INTO public.inventory (id, player_id, item_id) VALUES ($1, $3, $4), ($2, $3, $4)
        `, [remainingId, inventoryItemId, playerId, item.id])

        const target = { mode: 'other_player', playerId: crypto.randomUUID() }
        const use = () => request(path, { gameId, inventoryItemId, target }, token)
        const responses = await Promise.all([use(), use()])
        responses.sort((a, b) => a.status - b.status)
        assert.deepEqual(responses.map(r => r.status), [200, 404])
        assert.deepEqual(responses[0].body, { inventoryItemId })
        assert.equal(responses[1].body.code, 'NOT_FOUND')
        const saved = await db.query(`
          SELECT g.turn_number, p.position, p.coins, i.id
          FROM public.players AS p
          JOIN public.games AS g ON g.id = p.game_id
          JOIN public.inventory AS i ON i.player_id = p.id
          WHERE p.id = $1
        `, [playerId])
        assert.deepEqual(saved.rows, [{ turn_number: 0, position: 1, coins: 5, id: remainingId }])
        await assertBroadcasts(db, `game:${gameId}`, {
          event: 'inventory.removed', payload: { inventoryItemId, playerId },
        })
        await assertBroadcasts(db, `user:${id}`)
        await assertBroadcasts(db, `user:${otherId}`)
      } finally {
        await removeGame(db, gameId, boardId, id)
      }
    })
  })
}
