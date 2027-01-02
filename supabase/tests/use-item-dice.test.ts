import assert from 'node:assert/strict'
import * as effects from '../functions/_shared/repo/effects.ts'
import * as inventory from '../functions/_shared/repo/inventory.ts'
import { assertBroadcasts, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/use-item'

for (const { kind, previous } of [
  { kind: 'golden_dice', previous: 'cursed_dice' },
  { kind: 'cursed_dice', previous: 'golden_dice' },
] as const) {
  Deno.test(`${kind} replaces ${previous} only for the selected player and expires after a skip`, async () => {
    await withUsers(async (db, { id, token, otherId }) => {
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const [targetId, playerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
      await createBoard(db, boardId)
      try {
        await db.query(`
          INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
          VALUES ($1, $2, $3, 'DIC222', NOW(), $4)
        `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
        await db.query(`
          INSERT INTO public.players (id, game_id, user_id, created_at)
          VALUES ($1, $3, $4, '2020-01-01'), ($2, $3, $5, '2020-01-02')
        `, [targetId, playerId, gameId, otherId, id])
        await effects.upsert(db, { playerId, kind: previous, expiresRound: 2 })
        await effects.upsert(db, { playerId: targetId, kind: previous, expiresRound: 4 })
        const { rows: [item] } = await db.query('SELECT id FROM public.items WHERE kind = $1', [kind])
        const target = { mode: 'any_player', playerId: targetId }
        const use = (inventoryItemId: string) => request(path, { gameId, inventoryItemId, target }, token)
        const copy = await inventory.create(db, { playerId, itemId: item.id })
        assert.equal((await use(copy.id)).status, 200)
        const effect = { playerId: targetId, kind, expiresRound: 3 }
        const { rows } = await db.query(`
          SELECT event, payload - 'id' AS payload FROM realtime.messages
          WHERE topic = $1 AND extension = 'broadcast' ORDER BY cmin::TEXT::INTEGER
        `, [`game:${gameId}`])
        assert.deepEqual(rows, [
          { event: 'inventory.removed', payload: { inventoryItemId: copy.id, playerId, itemId: item.id } },
          { event: 'effect.removed', payload: { playerId: targetId, kind: previous } },
          { event: 'effect.applied', payload: { effect } },
        ])

        const repeat = await inventory.create(db, { playerId, itemId: item.id })
        assert.equal((await use(repeat.id)).status, 200)
        const list = async () => {
          const result = await request('/functions/v1/list-effects', { gameId }, token)
          assert.equal(result.status, 200)
          return result.body.effects
        }
        assert.deepEqual(await list(), [effect, { playerId, kind: previous, expiresRound: 2 }])
        const skip = (round: number, playerId: string) => request('/functions/v1/skip-turn', { gameId, round, playerId }, token)
        assert.equal((await skip(1, playerId)).status, 200)
        assert.deepEqual(await list(), [effect])
        assert.equal((await skip(2, targetId)).status, 200)
        assert.equal((await skip(2, playerId)).status, 200)
        assert.deepEqual(await list(), [])
        const removed = await db.query(`
          SELECT payload ->> 'kind' AS kind FROM realtime.messages
          WHERE topic = $1 AND extension = 'broadcast' AND event = 'effect.removed'
            AND payload ->> 'playerId' = $2
          ORDER BY kind
        `, [`game:${gameId}`, targetId])
        assert.deepEqual(removed.rows, [{ kind: 'cursed_dice' }, { kind: 'golden_dice' }])
      } finally {
        await removeGame(db, gameId, boardId, id)
      }
    })
  })
}

Deno.test('a player can buy golden_dice for five coins and finish from four steps away', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const playerId = crypto.randomUUID()
    await createBoard(db, boardId, ['bonus', 'bonus', 'bonus'])
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'DIC223', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: 1, playerId }])
      await db.query('INSERT INTO public.players (id, game_id, user_id, coins) VALUES ($1, $2, $3, 5)', [playerId, gameId, id])
      const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'golden_dice'")
      const buy = await request('/functions/v1/buy-item', { gameId, itemId: item.id }, token)
      assert.equal(buy.status, 200)
      assert.equal(buy.body.player.coins, 0)
      const use = await request(path, {
        gameId, inventoryItemId: buy.body.inventoryItem.id, target: { mode: 'any_player', playerId },
      }, token)
      assert.equal(use.status, 200)
      assert.deepEqual(await effects.list(db, { playerIds: [playerId] }), [
        { player_id: playerId, kind: 'golden_dice', expires_round: 2 },
      ])
      const roll = await request('/functions/v1/roll-dice', { gameId }, token)
      assert.equal(roll.status, 200)
      assert.ok([4, 5, 6].includes(roll.body.value))
      assert.equal(roll.body.position, 4)
      const game = await request('/functions/v1/get-game', { gameId }, token)
      assert.deepEqual(game.body.game.state, { type: 'finished', winnerId: playerId })
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('a failed golden_dice write restores the copy and the curse and cancels the broadcasts', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    const [targetId, playerId] = [crypto.randomUUID(), crypto.randomUUID()].sort()
    const maxRound = 2_147_483_647
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, started_at, state)
        VALUES ($1, $2, $3, 'DIC224', NOW(), $4)
      `, [gameId, boardId, id, { type: 'player_turn', round: maxRound - 1, playerId }])
      await db.query(`
        INSERT INTO public.players (id, game_id, user_id) VALUES ($1, $2, $3), ($4, $2, $5)
      `, [targetId, gameId, otherId, playerId, id])
      const curse = await effects.upsert(db, { playerId: targetId, kind: 'cursed_dice', expiresRound: maxRound })
      const { rows: [item] } = await db.query("SELECT id FROM public.items WHERE kind = 'golden_dice'")
      const copy = await inventory.create(db, { playerId, itemId: item.id })
      const use = await request(path, {
        gameId, inventoryItemId: copy.id, target: { mode: 'any_player', playerId: targetId },
      }, token)
      assert.equal(use.status, 500)
      assert.deepEqual(await effects.list(db, { gameIds: [gameId] }), [curse])
      assert.deepEqual(await inventory.list(db, { playerIds: [playerId] }), [copy])
      await assertBroadcasts(db, `game:${gameId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})
