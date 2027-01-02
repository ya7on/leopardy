import assert from 'node:assert/strict'
import * as inventory from '../functions/_shared/repo/inventory.ts'
import { assertBroadcasts, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/use-item'
const target = { mode: 'self' }

for (const { kind, before, after, updates } of [
  { kind: 'birthday', before: [2, 5, 5, 5], after: [11, 2, 2, 2], updates: [1, 2, 3, 0] },
  { kind: 'birthday', before: [2, 1, 0, 2], after: [5, 0, 0, 0], updates: [1, 3, 0] },
  { kind: 'birthday', before: [2, 3], after: [5, 0], updates: [1, 0] },
  { kind: 'birthday', before: [2, 0, 0], after: [2, 0, 0], updates: [] },
  { kind: 'birthday', before: [2], after: [2], updates: [] },
  { kind: 'redistribution', before: [0, 5, 10], after: [5, 5, 5], updates: [0, 2] },
  { kind: 'redistribution', before: [2, 5, 10], after: [5, 5, 5], updates: [0, 2] },
  { kind: 'redistribution', before: [0, 1, 1], after: [0, 0, 0], updates: [1, 2] },
  { kind: 'redistribution', before: [9, 0, 3], after: [4, 4, 4], updates: [0, 1, 2] },
  { kind: 'redistribution', before: [5, 5, 5], after: [5, 5, 5], updates: [] },
  { kind: 'redistribution', before: [0, 0], after: [0, 0], updates: [] },
  { kind: 'redistribution', before: [7], after: [7], updates: [] },
]) {
  Deno.test(`${kind} changes balances from [${before}] to [${after}] once and keeps the turn`, async () => {
    await withUsers(async (db, first) => {
      await withUsers(async (_, second) => {
        const boardId = crypto.randomUUID()
        const gameId = crypto.randomUUID()
        const otherGameId = crypto.randomUUID()
        const users = [first.id, first.otherId, second.id, second.otherId]
        const players = before.map((coins, i) => ({ id: crypto.randomUUID(), userId: users[i], position: 0, coins }))
        const playerId = players[0].id
        const state = { type: 'player_turn', round: 1, playerId }
        const { rows: [item] } = await db.query('SELECT id FROM public.items WHERE kind = $1', [kind])
        await createBoard(db, boardId)
        try {
          await db.query(`
            INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
            VALUES ($1, $3, $4, 'BDY222', NOW(), $5), ($2, $3, $6, 'BDY223', NULL, '{"type":"lobby"}')
          `, [gameId, otherGameId, boardId, first.id, state, first.otherId])
          await db.query('INSERT INTO public.players (game_id, user_id, coins) VALUES ($1, $2, 7)', [otherGameId, first.otherId])
          for (const [i, player] of players.entries()) {
            await db.query(`
              INSERT INTO public.players (id, game_id, user_id, coins, created_at)
              VALUES ($1, $2, $3, $4, $5)
            `, [player.id, gameId, player.userId, player.coins, new Date(Date.UTC(2020, 0, i + 1))])
          }
          const copy = await inventory.create(db, { playerId, itemId: item.id })
          const body = { gameId, inventoryItemId: copy.id, target }
          const use = () => request(path, body, first.token)
          const responses = await Promise.all([use(), use()])
          responses.sort((a, b) => a.status - b.status)
          assert.deepEqual(responses.map(r => r.status), [200, 404])
          assert.deepEqual(responses[0].body, { inventoryItemId: copy.id })
          assert.deepEqual(await inventory.list(db, { playerIds: [playerId] }), [])

          const saved = await db.query(`
            SELECT id, user_id AS "userId", position, coins FROM public.players
            WHERE game_id = $1 ORDER BY created_at, id
          `, [gameId])
          const expected = players.map((player, i) => ({ ...player, coins: after[i] }))
          assert.deepEqual(saved.rows, expected)
          assert.deepEqual((await db.query('SELECT state FROM public.games WHERE id = $1', [gameId])).rows, [{ state }])
          assert.deepEqual((await db.query('SELECT coins FROM public.players WHERE game_id = $1', [otherGameId])).rows, [{ coins: 7 }])
          await assertBroadcasts(db, `game:${otherGameId}`)

          const messages = await db.query(`
            SELECT event, private, payload - 'id' AS payload FROM realtime.messages
            WHERE topic = $1 AND extension = 'broadcast'
            ORDER BY cmin::TEXT::INTEGER
          `, [`game:${gameId}`])
          assert.deepEqual(messages.rows, [
            { event: 'inventory.removed', private: true, payload: { inventoryItemId: copy.id, playerId, itemId: item.id } },
            ...updates.map(i => ({ event: 'player.updated', private: true, payload: { player: expected[i] } })),
          ])
        } finally {
          await db.query('DELETE FROM public.players WHERE game_id = $1', [otherGameId])
          await db.query('DELETE FROM public.games WHERE id = $1', [otherGameId])
          await removeGame(db, gameId, boardId, first.id)
        }
      })
    })
  })
}

Deno.test('birthday rejects other targets and rolls back all transfers and broadcasts on a failed credit', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [playerId, otherId, thirdId] = [crypto.randomUUID(), crypto.randomUUID(), crypto.randomUUID()].sort()
      const maxCoins = 2_147_483_647
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'BDY224', NOW(), $4)
        `, [gameId, boardId, first.id, { type: 'player_turn', round: 1, playerId }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, coins)
          VALUES ($1, $2, $3, $4), ($5, $2, $6, 3), ($7, $2, $8, 1)
        `, [playerId, gameId, first.id, maxCoins, otherId, first.otherId, thirdId, second.id])
        const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'birthday'")
        const copy = await inventory.create(db, { playerId, itemId: item.id })
        const body = { gameId, inventoryItemId: copy.id, target }
        for (const mode of ['other_player', 'any_player']) {
          const invalid = { ...body, target: { mode, playerId: otherId } }
          assert.equal((await request(path, invalid, first.token)).status, 400)
        }
        assert.equal((await request(path, body, first.token)).status, 500)
        const saved = await db.query('SELECT coins FROM public.players WHERE game_id = $1 ORDER BY id', [gameId])
        assert.deepEqual(saved.rows, [{ coins: maxCoins }, { coins: 3 }, { coins: 1 }])
        assert.deepEqual(await inventory.list(db, { playerIds: [playerId] }), [copy])
        await assertBroadcasts(db, `game:${gameId}`)
      } finally {
        await removeGame(db, gameId, boardId, first.id)
      }
    })
  })
})

Deno.test('birthday and a concurrent purchase by a payer preserve both changes', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [playerId, payerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      const { rows: [birthday] } = await db.query("SELECT id FROM public.items WHERE kind = 'birthday'")
      const { rows: [cursedDice] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'BDY225', NOW(), $4)
        `, [gameId, boardId, first.id, { type: 'player_turn', round: 1, playerId }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, coins)
          VALUES ($1, $2, $3, 0), ($4, $2, $5, 8)
        `, [playerId, gameId, first.id, payerId, second.id])
        const copy = await inventory.create(db, { playerId, itemId: birthday.id })
        const [use, purchase] = await Promise.all([
          request(path, { gameId, inventoryItemId: copy.id, target }, first.token),
          request('/functions/v1/buy-item', { gameId, itemId: cursedDice.id }, second.token),
        ])
        assert.equal(use.status, 200)
        assert.equal(purchase.status, 200)
        const saved = await db.query(`
          SELECT p.coins, i.item_id FROM public.players AS p
          LEFT JOIN public.inventory AS i ON i.player_id = p.id
          WHERE p.game_id = $1 ORDER BY p.id
        `, [gameId])
        assert.deepEqual(saved.rows, [{ coins: 3, item_id: null }, { coins: 0, item_id: cursedDice.id }])
      } finally {
        await removeGame(db, gameId, boardId, first.id)
      }
    })
  })
})

Deno.test('redistribution rejects other targets and preserves a concurrent purchase', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [playerId, buyerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'redistribution'")
      const { rows: [cursedDice] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'RDS222', NOW(), $4)
        `, [gameId, boardId, first.id, { type: 'player_turn', round: 1, playerId }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, coins)
          VALUES ($1, $2, $3, 2), ($4, $2, $5, 12)
        `, [playerId, gameId, first.id, buyerId, second.id])
        const copy = await inventory.create(db, { playerId, itemId: item.id })
        const body = { gameId, inventoryItemId: copy.id, target }
        for (const mode of ['other_player', 'any_player']) {
          const invalid = { ...body, target: { mode, playerId: buyerId } }
          assert.equal((await request(path, invalid, first.token)).status, 400)
        }
        assert.deepEqual(await inventory.list(db, { playerIds: [playerId] }), [copy])
        await assertBroadcasts(db, `game:${gameId}`)

        const [use, purchase] = await Promise.all([
          request(path, body, first.token),
          request('/functions/v1/buy-item', { gameId, itemId: cursedDice.id }, second.token),
        ])
        assert.equal(use.status, 200)
        assert.equal(purchase.status, 200)
        const saved = await db.query(`
          SELECT p.coins, i.item_id FROM public.players AS p
          LEFT JOIN public.inventory AS i ON i.player_id = p.id
          WHERE p.game_id = $1 ORDER BY p.id
        `, [gameId])
        if (purchase.body.player.coins === 7) {
          assert.deepEqual(saved.rows, [{ coins: 4, item_id: null }, { coins: 4, item_id: cursedDice.id }])
        } else {
          assert.equal(purchase.body.player.coins, 2)
          assert.deepEqual(saved.rows, [{ coins: 7, item_id: null }, { coins: 2, item_id: cursedDice.id }])
        }
      } finally {
        await removeGame(db, gameId, boardId, first.id)
      }
    })
  })
})
