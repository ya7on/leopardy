import assert from 'node:assert/strict'
import { assertBroadcasts, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/buy-item'

Deno.test('buy-item requires an active game, the current turn and an item for sale', async () => {
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  const playerId = crypto.randomUUID()
  const otherPlayerId = crypto.randomUUID()
  assert.equal((await request(path, {})).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const { rows: catalog } = await db.query('SELECT id, kind FROM public.items')
    const cursedDice = catalog.find(item => item.kind === 'cursed_dice')
    const magnet = catalog.find(item => item.kind === 'magnet')
    const birthday = catalog.find(item => item.kind === 'birthday')
    const redistribution = catalog.find(item => item.kind === 'redistribution')
    assert.ok(cursedDice && magnet && birthday && redistribution)
    const itemId = cursedDice.id
    const buy = () => request(path, { gameId, itemId, userId: otherId }, token)
    assert.equal((await request(path, { gameId, itemId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, { gameId: 'bad', itemId }, token)).status, 400)
    assert.equal((await request(path, { gameId, itemId: 'bad' }, token)).status, 400)
    assert.equal((await buy()).status, 404)

    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'BUY222', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      await db.query('INSERT INTO public.players (id, game_id, user_id, coins) VALUES ($1, $2, $3, 10)', [
        otherPlayerId, gameId, otherId,
      ])
      assert.equal((await buy()).status, 404, 'The caller cannot buy for another player')
      await db.query('INSERT INTO public.players (id, game_id, user_id, coins) VALUES ($1, $2, $3, 10)', [
        playerId, gameId, id,
      ])
      assert.equal((await buy()).status, 403, 'The game has not started')
      await db.query('UPDATE public.games SET started_at = NOW(), finished_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await buy()).status, 403, 'Finished game')
      await db.query('UPDATE public.games SET finished_at = NULL WHERE id = $1', [gameId])
      assert.equal((await buy()).status, 403, 'A start time alone does not allow a purchase in the lobby')
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'player_turn', round: 1, playerId: otherPlayerId },
      ])
      const denied = await buy()
      assert.equal(denied.status, 403)
      assert.equal(denied.body.code, 'FORBIDDEN')
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'player_turn', round: 1, playerId },
      ])
      assert.equal((await request(path, { gameId, itemId: crypto.randomUUID() }, token)).status, 404)
      assert.equal((await request(path, { gameId, itemId: magnet.id, price: 0 }, token)).status, 403)
      assert.equal((await request(path, { gameId, itemId: birthday.id, price: 0 }, token)).status, 403)
      assert.equal((await request(path, { gameId, itemId: redistribution.id, price: 0 }, token)).status, 403)

      const players = await db.query(`
        SELECT p.coins, i.id AS copy FROM public.players AS p
        LEFT JOIN public.inventory AS i ON i.player_id = p.id
        WHERE p.game_id = $1
      `, [gameId])
      assert.deepEqual(players.rows, [{ coins: 10, copy: null }, { coins: 10, copy: null }])
      await assertBroadcasts(db, `game:${gameId}`)
      await assertBroadcasts(db, `user:${id}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('buy-item serializes competing purchases and broadcasts one copy to the game', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const otherPlayerId = crypto.randomUUID()
    const { rows: [cursedDice] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
    const itemId = cursedDice.id
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'BUY223', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, position, coins)
        VALUES ($1, $2, $3, 7, 5), ($4, $2, $5, 0, 10)
      `, [playerId, gameId, id, otherPlayerId, otherId])

      const buy = () => request(path, { gameId, itemId, price: 0, userId: otherId, playerId: otherPlayerId }, token)
      const responses = await Promise.all([buy(), buy()])
      responses.sort((a, b) => a.status - b.status)
      assert.deepEqual(responses.map(r => r.status), [200, 403])
      assert.equal(responses[1].body.code, 'FORBIDDEN')

      const player = { id: playerId, userId: id, position: 7, coins: 0 }
      const saved = await db.query(`
        SELECT p.id, p.coins, i.id AS copy, i.item_id, i.created_at
        FROM public.players AS p
        LEFT JOIN public.inventory AS i ON i.player_id = p.id
        WHERE p.game_id = $1 ORDER BY p.position
      `, [gameId])
      const { copy, created_at } = saved.rows[1]
      const inventoryItem = { id: copy, playerId, itemId, createdAt: created_at.toISOString() }
      assert.deepEqual(responses[0].body, { player, inventoryItem })
      assert.deepEqual(saved.rows, [
        { id: otherPlayerId, coins: 10, copy: null, item_id: null, created_at: null },
        { id: playerId, coins: 0, copy, item_id: itemId, created_at },
      ])
      await assertBroadcasts(db, `game:${gameId}`,
        { event: 'inventory.added', payload: { inventoryItem } },
        { event: 'player.updated', payload: { player } },
      )
      await assertBroadcasts(db, `user:${id}`)
      await assertBroadcasts(db, `user:${otherId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('buy-item allows repeat purchases at zero price and records each copy separately', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const { rows: [item] } = await db.query("SELECT id, price FROM public.items WHERE kind = 'cursed_dice'")
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'BUY224', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      await db.query('UPDATE public.items SET price = 0 WHERE id = $1', [item.id])
      const copies = []
      for (let i = 0; i < 2; i++) {
        const response = await request(path, { gameId, itemId: item.id }, token)
        assert.equal(response.status, 200)
        assert.equal(response.body.player.coins, 0)
        copies.push(response.body.inventoryItem.id)
      }
      assert.notEqual(copies[0], copies[1])
      const inventory = await db.query('SELECT id FROM public.inventory WHERE player_id = $1', [playerId])
      assert.deepEqual(inventory.rows.map(row => row.id).sort(), copies.sort())
      const player = await db.query('SELECT coins FROM public.players WHERE id = $1', [playerId])
      assert.equal(player.rows[0].coins, 0)
    } finally {
      await db.query('UPDATE public.items SET price = $2 WHERE id = $1', [item.id, item.price])
      await removeGame(db, gameId, boardId, id)
    }
  })
})
