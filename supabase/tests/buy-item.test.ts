import assert from 'node:assert/strict'
import { assertBroadcasts, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/buy-item'

Deno.test('buy-item requires game.play, an active game, membership and an item for sale', async () => {
  const boardId = crypto.randomUUID()
  const gameId = crypto.randomUUID()
  assert.equal((await request(path, {})).status, 401)

  await withUsers(async (db, { id, token, otherId }) => {
    const { rows: catalog } = await db.query('SELECT id, kind FROM public.items')
    const banana = catalog.find(item => item.kind === 'banana')
    const magnet = catalog.find(item => item.kind === 'magnet')
    assert.ok(banana && magnet)
    const itemId = banana.id
    const buy = () => request(path, { gameId, itemId, userId: otherId }, token)
    assert.equal((await buy()).status, 403)
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    assert.equal((await request(path, { gameId, itemId }, token, 'PUT')).status, 400)
    assert.equal((await request(path, { gameId: 'bad', itemId }, token)).status, 400)
    assert.equal((await request(path, { gameId, itemId: 'bad' }, token)).status, 400)
    assert.equal((await buy()).status, 404)

    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Shop')", [boardId])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW() + INTERVAL '1 day')
      `, [gameId, boardId])
      await db.query('INSERT INTO public.players (game_id, user_id, coins) VALUES ($1, $2, 10)', [gameId, otherId])
      assert.equal((await buy()).status, 404, 'The caller cannot buy for another player')
      await db.query('INSERT INTO public.players (game_id, user_id, coins) VALUES ($1, $2, 10)', [gameId, id])
      assert.equal((await buy()).status, 403, 'Upcoming game')
      await db.query('UPDATE public.games SET starts_at = NOW(), finished_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await buy()).status, 403, 'Finished game')
      await db.query('UPDATE public.games SET finished_at = NULL WHERE id = $1', [gameId])
      assert.equal((await request(path, { gameId, itemId: crypto.randomUUID() }, token)).status, 404)
      assert.equal((await request(path, { gameId, itemId: magnet.id, price: 0 }, token)).status, 403)

      const players = await db.query(`
        SELECT p.coins, i.id AS copy FROM public.players AS p
        LEFT JOIN public.inventory AS i ON i.player_id = p.id
        WHERE p.game_id = $1
      `, [gameId])
      assert.deepEqual(players.rows, [{ coins: 10, copy: null }, { coins: 10, copy: null }])
      assert.deepEqual((await db.query('SELECT id FROM public.game_events WHERE game_id = $1', [gameId])).rows, [])
      await assertBroadcasts(db, `game:${gameId}`)
      await assertBroadcasts(db, `user:${id}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('buy-item serializes competing purchases and records one debit and one private copy', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    const otherPlayerId = crypto.randomUUID()
    const { rows: [banana] } = await db.query("SELECT id FROM public.items WHERE kind = 'banana'")
    const itemId = banana.id
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Shop')", [boardId])
    try {
      await db.query('INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW())', [gameId, boardId])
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
      const item = { id: copy, playerId, itemId, createdAt: created_at.toISOString() }
      assert.deepEqual(responses[0].body, { player, item })
      assert.deepEqual(saved.rows, [
        { id: otherPlayerId, coins: 10, copy: null, item_id: null, created_at: null },
        { id: playerId, coins: 0, copy, item_id: itemId, created_at },
      ])
      const events = await db.query(`
        SELECT t.player_id, t.amount, i.kind, i.item_id
        FROM public.game_events AS e
        LEFT JOIN public.coin_transactions AS t ON t.event_id = e.id
        LEFT JOIN public.item_events AS i ON i.event_id = e.id AND i.player_id = t.player_id
        WHERE e.game_id = $1
      `, [gameId])
      assert.deepEqual(events.rows, [{ player_id: playerId, amount: -5, kind: 'add', item_id: itemId }])
      await assertBroadcasts(db, `game:${gameId}`, { event: 'player.updated', payload: { player } })
      await assertBroadcasts(db, `user:${id}`, { event: 'inventory.added', payload: { item } })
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
    const { rows: [item] } = await db.query("SELECT id, price FROM public.items WHERE kind = 'banana'")
    await db.query("INSERT INTO private.user_roles VALUES ($1, 'player')", [id])
    await db.query("INSERT INTO public.boards (id, name) VALUES ($1, 'Shop')", [boardId])
    try {
      await db.query('INSERT INTO public.games (id, board_id, starts_at) VALUES ($1, $2, NOW())', [gameId, boardId])
      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      await db.query('UPDATE public.items SET price = 0 WHERE id = $1', [item.id])
      const copies = []
      for (let i = 0; i < 2; i++) {
        const response = await request(path, { gameId, itemId: item.id }, token)
        assert.equal(response.status, 200)
        assert.equal(response.body.player.coins, 0)
        copies.push(response.body.item.id)
      }
      assert.notEqual(copies[0], copies[1])
      const inventory = await db.query('SELECT id FROM public.inventory WHERE player_id = $1', [playerId])
      assert.deepEqual(inventory.rows.map(row => row.id).sort(), copies.sort())
      const transactions = await db.query('SELECT amount FROM public.coin_transactions WHERE player_id = $1', [playerId])
      assert.deepEqual(transactions.rows, [{ amount: 0 }, { amount: 0 }])
    } finally {
      await db.query('UPDATE public.items SET price = $2 WHERE id = $1', [item.id, item.price])
      await removeGame(db, gameId, boardId, id)
    }
  })
})
