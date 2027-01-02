import assert from 'node:assert/strict'
import * as effects from '../functions/_shared/repo/effects.ts'
import * as inventory from '../functions/_shared/repo/inventory.ts'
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
    assert.equal((await request(path, body, token, 'PUT')).status, 400)
    assert.equal((await request(path, { gameId: 'bad', inventoryItemId, target }, token)).status, 400)
    assert.equal((await request(path, { gameId, target }, token)).status, 400)
    assert.equal((await use('bad')).status, 400)
    for (const invalid of [
      undefined, null, {}, { mode: 'unknown' }, { mode: 'self', playerId },
      { mode: 'other_player' }, { mode: 'other_player', playerId: 'bad' },
      { mode: 'any_player' }, { mode: 'any_player', playerId: 'bad' },
    ]) {
      assert.equal((await request(path, { ...body, target: invalid }, token)).status, 400)
    }
    assert.equal((await use()).status, 404)

    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $3, $4, 'USE222', '{"type":"lobby"}'), ($2, $3, $5, 'USE223', '{"type":"lobby"}')
      `, [gameId, otherGameId, boardId, otherId, id])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3), ($4, $5, $6)
      `, [otherPlayerId, gameId, otherId, secondGamePlayerId, otherGameId, id])
      assert.equal((await use()).status, 404, 'The caller is not a player in this game')
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, created_at) VALUES ($1, $2, $3, '2020-01-01')
      `, [playerId, gameId, id])
      const { rows: [cursedDice] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      await db.query(`
        INSERT INTO public.inventory (id, player_id, item_id) VALUES ($1, $2, $7), ($3, $4, $7), ($5, $6, $7)
      `, [inventoryItemId, playerId, otherCopy, otherPlayerId, secondGameCopy, secondGamePlayerId, cursedDice.id])

      assert.equal((await use()).status, 403, 'The game has not started')
      await db.query('UPDATE public.games SET started_at = NOW(), finished_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await use()).status, 403, 'The game has finished')
      await db.query('UPDATE public.games SET finished_at = NULL WHERE id = $1', [gameId])
      assert.equal((await use()).status, 403, 'The game is still in the lobby')
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'player_turn', round: 1, playerId: otherPlayerId },
      ])
      assert.equal((await use()).status, 403, 'Another player has the turn')
      await db.query('UPDATE public.games SET state = $2, updated_at = NOW() WHERE id = $1', [
        gameId, { type: 'player_turn', round: 2, playerId },
      ])
      const missing = await use(crypto.randomUUID())
      assert.equal(missing.status, 404)
      for (const copy of [otherCopy, secondGameCopy, cursedDice.id]) {
        const response = await use(copy)
        assert.equal(response.status, 404)
        assert.deepEqual(response.body, missing.body)
      }
      const copies = await db.query('SELECT id FROM public.inventory WHERE player_id IN ($1, $2, $3)', [
        playerId, otherPlayerId, secondGamePlayerId,
      ])
      assert.deepEqual(copies.rows.map(row => row.id).sort(), [inventoryItemId, otherCopy, secondGameCopy].sort())

      const targets = [[inventoryItemId, 'any_player']]
      for (const kind of ['magnet', 'penalty', 'golden_dice']) {
        const { rows: [item] } = await db.query('SELECT id FROM public.items WHERE kind = $1', [kind])
        const copy = await inventory.create(db, { playerId, itemId: item.id })
        targets.push([copy.id, kind === 'golden_dice' ? 'any_player' : 'other_player'])
      }
      for (const [copyId, mode] of targets) {
        const useOn = (playerId: string, targetMode = mode) => request(path, {
          gameId, inventoryItemId: copyId, target: { mode: targetMode, playerId },
        }, token)
        assert.equal((await use(copyId)).status, 400)
        const wrongMode = mode === 'any_player' ? 'other_player' : 'any_player'
        assert.equal((await useOn(otherPlayerId, wrongMode)).status, 400)
        if (mode === 'other_player') assert.equal((await useOn(playerId)).status, 400)
        assert.equal((await useOn(crypto.randomUUID())).status, 404)
        assert.equal((await useOn(secondGamePlayerId)).status, 404)
        assert.equal((await db.query('SELECT id FROM public.inventory WHERE id = $1', [copyId])).rowCount, 1)
      }
      assert.deepEqual(await effects.list(db, { playerIds: [playerId, secondGamePlayerId] }), [])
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

Deno.test('a failed credit restores the magnet and both balances and cancels the broadcasts', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const [playerId, otherPlayerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'USE224', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      const maxCoins = 2_147_483_647
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, coins)
        VALUES ($1, $2, $3, $4), ($5, $2, $6, 5)
      `, [playerId, gameId, id, maxCoins, otherPlayerId, otherId])
      const { rows: [magnet] } = await db.query("SELECT id FROM public.items WHERE kind = 'magnet'")
      const copy = await inventory.create(db, { playerId, itemId: magnet.id })
      const response = await request(path, {
        gameId, inventoryItemId: copy.id, target: { mode: 'other_player', playerId: otherPlayerId },
      }, token)
      assert.equal(response.status, 500)
      const balances = await db.query('SELECT coins FROM public.players WHERE game_id = $1 ORDER BY id', [gameId])
      assert.deepEqual(balances.rows, [{ coins: maxCoins }, { coins: 5 }])
      assert.deepEqual(await inventory.list(db, { playerIds: [playerId] }), [copy])
      await assertBroadcasts(db, `game:${gameId}`)
      await assertBroadcasts(db, `user:${id}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

for (const { kind, coins, amount } of [
  { kind: 'cursed_dice', coins: 15, amount: 0 },
  { kind: 'golden_dice', coins: 15, amount: 0 },
  { kind: 'magnet', coins: 0, amount: 0 },
  { kind: 'magnet', coins: 3, amount: 3 },
  { kind: 'magnet', coins: 5, amount: 5 },
  { kind: 'magnet', coins: 15, amount: 5 },
  { kind: 'penalty', coins: 0, amount: 0 },
  { kind: 'penalty', coins: 3, amount: 3 },
  { kind: 'penalty', coins: 5, amount: 5 },
  { kind: 'penalty', coins: 8, amount: 5 },
]) {
  Deno.test(`use-item consumes one ${kind} and takes ${amount} of ${coins} coins once`, async () => {
    await withUsers(async (db, { id, token, otherId }) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [playerId, otherPlayerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      const inventoryItemId = crypto.randomUUID()
      const remainingId = crypto.randomUUID()
      const state = { type: 'player_turn', round: 1, playerId }
      const { rows: [item] } = await db.query('SELECT id FROM public.items WHERE kind = $1', [kind])
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'USE225', NOW(), $4)
        `, [gameId, boardId, id, state])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, position, coins)
          VALUES ($1, $2, $3, 1, 5), ($4, $2, $5, 0, $6)
        `, [playerId, gameId, id, otherPlayerId, otherId, coins])
        await db.query(`
          INSERT INTO public.inventory (id, player_id, item_id) VALUES ($1, $3, $4), ($2, $3, $4)
        `, [remainingId, inventoryItemId, playerId, item.id])

        const dice = kind === 'cursed_dice' || kind === 'golden_dice'
        const target = { mode: dice ? 'any_player' : 'other_player', playerId: otherPlayerId }
        const use = () => request(path, { gameId, inventoryItemId, target }, token)
        const responses = await Promise.all([use(), use()])
        responses.sort((a, b) => a.status - b.status)
        assert.deepEqual(responses.map(r => r.status), [200, 404])
        assert.deepEqual(responses[0].body, { inventoryItemId })
        assert.equal(responses[1].body.code, 'NOT_FOUND')
        const saved = await db.query(`
          SELECT g.state, p.position, p.coins, i.id
          FROM public.players AS p
          JOIN public.games AS g ON g.id = p.game_id
          LEFT JOIN public.inventory AS i ON i.player_id = p.id
          WHERE p.game_id = $1 ORDER BY p.id
        `, [gameId])
        const credit = kind === 'magnet' ? amount : 0
        assert.deepEqual(saved.rows, [
          { state, position: 1, coins: 5 + credit, id: remainingId },
          { state, position: 0, coins: coins - amount, id: null },
        ])

        // In one transaction, cmin gives the command sequence for the inserts.
        const messages = await db.query(`
          SELECT event, private, payload - 'id' AS payload
          FROM realtime.messages
          WHERE topic = $1 AND extension = 'broadcast'
          ORDER BY cmin::TEXT::INTEGER
        `, [`game:${gameId}`])
        const owner = { id: playerId, userId: id, position: 1, coins: 5 + credit }
        const other = { id: otherPlayerId, userId: otherId, position: 0, coins: coins - amount }
        assert.deepEqual(messages.rows, [
          { event: 'inventory.removed', private: true, payload: { inventoryItemId, playerId, itemId: item.id } },
          ...(dice ? [
            { event: 'effect.applied', private: true, payload: { effect: { playerId: otherPlayerId, kind, expiresRound: 2 } } },
          ] : []),
          ...(amount === 0 ? [] : [
            { event: 'player.updated', private: true, payload: { player: other } },
          ]),
          ...(credit === 0 ? [] : [
            { event: 'player.updated', private: true, payload: { player: owner } },
          ]),
        ])
        assert.deepEqual(await effects.list(db, { playerIds: [playerId, otherPlayerId] }), dice
          ? [{ player_id: otherPlayerId, kind, expires_round: 2 }]
          : [])
        await assertBroadcasts(db, `user:${id}`)
        await assertBroadcasts(db, `user:${otherId}`)
      } finally {
        await removeGame(db, gameId, boardId, id)
      }
    })
  })
}

Deno.test('any_player lets the current player use cursed_dice on the current turn in a solo game', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    await createBoard(db, boardId, ['bonus', 'bonus', 'bonus', 'bonus', 'bonus', 'bonus'])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'USE228', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query('INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3)', [playerId, gameId, id])
      const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      const copy = await inventory.create(db, { playerId, itemId: item.id })
      const target = { mode: 'any_player', playerId }
      const response = await request(path, { gameId, inventoryItemId: copy.id, target }, token)
      assert.equal(response.status, 200)
      assert.deepEqual(await effects.list(db, { playerIds: [playerId] }), [
        { player_id: playerId, kind: 'cursed_dice', expires_round: 2 },
      ])
      const roll = await request('/functions/v1/roll-dice', { gameId }, token)
      assert.equal(roll.status, 200)
      assert.ok(roll.body.value >= 1 && roll.body.value <= 3)
      assert.deepEqual(await effects.list(db, { playerIds: [playerId] }), [])
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('use-item sends effect.applied for each use even when the expiry round stays the same', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const [targetId, playerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'USE227', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id, created_at)
        VALUES ($1, $3, $4, '2020-01-01'), ($2, $3, $5, '2020-01-02')
      `, [targetId, playerId, gameId, otherId, id])
      const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      const target = { mode: 'any_player', playerId: targetId }
      const list = () => effects.list(db, { playerIds: [playerId, targetId] })
      await effects.upsert(db, { playerId: targetId, kind: 'cursed_dice', expiresRound: 2 })
      const expected = [{ player_id: targetId, kind: 'cursed_dice', expires_round: 3 }]
      const applied = {
        event: 'effect.applied', payload: { effect: { playerId: targetId, kind: 'cursed_dice', expiresRound: 3 } },
      }
      for (let uses = 1; uses <= 2; uses++) {
        const copy = await inventory.create(db, { playerId, itemId: item.id })
        const response = await request(path, { gameId, inventoryItemId: copy.id, target }, token)
        assert.equal(response.status, 200)
        assert.deepEqual(await list(), expected)
        const { rows } = await db.query(`
          SELECT event, payload - 'id' AS payload FROM realtime.messages
          WHERE topic = $1 AND extension = 'broadcast' AND event LIKE 'effect.%'
        `, [`game:${gameId}`])
        assert.deepEqual(rows, Array(uses).fill(applied))
      }

      const skip = (round: number, playerId: string) => request('/functions/v1/skip-turn', { gameId, round, playerId }, token)
      assert.equal((await skip(1, playerId)).status, 200)
      assert.deepEqual(await list(), expected)
      assert.equal((await skip(2, targetId)).status, 200)
      assert.equal((await skip(2, playerId)).status, 200)
      assert.deepEqual(await list(), [])
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('a magnet transfers coins while the server rejects a concurrent purchase by the target', async () => {
  await withUsers(async (db, first) => {
    await withUsers(async (_, second) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [playerId, otherPlayerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      const { rows: [magnet] } = await db.query("SELECT id FROM public.items WHERE kind = 'magnet'")
      const { rows: [cursedDice] } = await db.query("SELECT id FROM public.items WHERE kind = 'cursed_dice'")
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'USE226', NOW(), $4)
        `, [gameId, boardId, first.id, { type: 'player_turn', round: 1, playerId }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, coins)
          VALUES ($1, $2, $3, 0), ($4, $2, $5, 10)
        `, [playerId, gameId, first.id, otherPlayerId, second.id])
        const copy = await inventory.create(db, { playerId, itemId: magnet.id })
        const target = { mode: 'other_player', playerId: otherPlayerId }
        const [use, purchase] = await Promise.all([
          request(path, { gameId, inventoryItemId: copy.id, target }, first.token),
          request('/functions/v1/buy-item', { gameId, itemId: cursedDice.id }, second.token),
        ])
        assert.equal(use.status, 200)
        assert.equal(purchase.status, 403)
        assert.equal(purchase.body.code, 'FORBIDDEN')
        const saved = await db.query(`
          SELECT p.coins, i.item_id FROM public.players AS p
          LEFT JOIN public.inventory AS i ON i.player_id = p.id
          WHERE p.game_id = $1 ORDER BY p.id
        `, [gameId])
        assert.deepEqual(saved.rows, [{ coins: 5, item_id: null }, { coins: 5, item_id: null }])
      } finally {
        await removeGame(db, gameId, boardId, first.id)
      }
    })
  })
})
