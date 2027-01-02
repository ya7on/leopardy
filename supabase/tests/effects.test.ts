import assert from 'node:assert/strict'
import * as effects from '../functions/_shared/repo/effects.ts'
import * as players from '../functions/_shared/repo/players.ts'
import { createBoard, withUsers } from './local-supabase.ts'

Deno.test('effects.list filters by player IDs and game IDs and returns each effect once', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_effects')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const otherGameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $3, $4, 'EFF222', '{"type":"lobby"}'), ($2, $3, $4, 'EFF226', '{"type":"lobby"}')
      `, [gameId, otherGameId, boardId, id])
      const player = await players.create(tx, { gameId, userId: id })
      const other = await players.create(tx, { gameId: otherGameId, userId: otherId })
      const [first, second] = [player.id, other.id].sort()
      const { rows } = await tx.query<effects.EffectRow>(`
        INSERT INTO public.player_effects (player_id, kind, remaining_turns)
        VALUES ($1, 'cursed_dice', 1), ($2, 'cursed_dice', 5)
        RETURNING *
      `, [first, second])

      const all = await effects.list(tx)
      const playerIds = [second, first, first]
      assert.deepEqual(all.filter(row => playerIds.includes(row.player_id)), rows)
      assert.deepEqual(await effects.list(tx, { playerIds: [first] }), [rows[0]])
      assert.deepEqual(await effects.list(tx, { playerIds }), rows)
      assert.deepEqual(await effects.list(tx, { playerIds: [] }), [])
      assert.deepEqual(await effects.list(tx, { gameIds: [] }), [])
      assert.deepEqual(await effects.list(tx, { gameIds: [gameId, otherGameId, gameId] }), rows)
      assert.deepEqual(await effects.list(tx, { gameIds: [gameId], playerIds: [other.id] }), [])
      await tx.query('ROLLBACK TO SAVEPOINT original_effects')
    })
  })
})

Deno.test('effects.upsert keeps one effect with the largest number of turns', async () => {
  await withUsers(async (db, { id }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_effects')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'EFF225', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      const player = await players.create(tx, { gameId, userId: id })
      const input = { playerId: player.id, kind: 'cursed_dice', remainingTurns: 3 } as const
      const original = { player_id: player.id, kind: input.kind, remaining_turns: 3 }
      assert.deepEqual(await effects.upsert(tx, input), original)
      assert.deepEqual(await effects.upsert(tx, input), original)
      assert.deepEqual(await effects.upsert(tx, { ...input, remainingTurns: 2 }), original)
      const extended = { ...original, remaining_turns: 4 }
      assert.deepEqual(await effects.upsert(tx, { ...input, remainingTurns: 4 }), extended)
      assert.deepEqual(await effects.list(tx, { playerIds: [player.id] }), [extended])
      await tx.query('ROLLBACK TO SAVEPOINT original_effects')
    })
  })
})

Deno.test('effects.remove returns each matching effect once and only for the specified player', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_effects')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'EFF227', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      const { id: playerId } = await players.create(tx, { gameId, userId: id })
      const other = await players.create(tx, { gameId, userId: otherId })
      const curse = await effects.upsert(tx, { playerId, kind: 'cursed_dice', remainingTurns: 2 })
      const gold = await effects.upsert(tx, { playerId, kind: 'golden_dice', remainingTurns: 1 })
      const separate = await effects.upsert(tx, { playerId: other.id, kind: 'golden_dice', remainingTurns: 1 })

      assert.deepEqual(await effects.remove(tx, { playerId, kinds: [] }), [])
      await tx.query('SAVEPOINT before_removal')
      assert.deepEqual(await effects.remove(tx, { playerId, kinds: ['golden_dice'] }), [gold])
      assert.deepEqual(await effects.list(tx, { playerIds: [playerId] }), [curse])
      await tx.query('ROLLBACK TO SAVEPOINT before_removal')

      const kinds: effects.EffectKind[] = ['golden_dice', 'cursed_dice', 'golden_dice']
      const removed = await effects.remove(tx, { playerId, kinds })
      assert.deepEqual(removed.sort((a, b) => a.kind.localeCompare(b.kind)), [curse, gold])
      assert.deepEqual(await effects.remove(tx, { playerId, kinds }), [])
      assert.deepEqual(await effects.list(tx, { gameIds: [gameId] }), [separate])
      await tx.query('ROLLBACK TO SAVEPOINT original_effects')
    })
  })
})

Deno.test('effects.decrement and effects.removeExpired change only the effects of the specified player', async () => {
  await withUsers(async (db, { id, otherId }) => {
    await db.transaction(async tx => {
      await tx.query('SAVEPOINT original_effects')
      const boardId = crypto.randomUUID()
      const gameId = crypto.randomUUID()
      const otherGameId = crypto.randomUUID()
      await createBoard(tx, boardId)
      await tx.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $3, $4, 'EFF223', '{"type":"lobby"}'), ($2, $3, $4, 'EFF224', '{"type":"lobby"}')
      `, [gameId, otherGameId, boardId, id])
      const player = await players.create(tx, { gameId, userId: id })
      const other = await players.create(tx, { gameId, userId: otherId })
      const separate = await players.create(tx, { gameId: otherGameId, userId: id })
      const { rows } = await tx.query<effects.EffectRow>(`
        INSERT INTO public.player_effects (player_id, kind, remaining_turns)
        VALUES ($1, 'cursed_dice', 2), ($2, 'cursed_dice', 4), ($3, 'cursed_dice', 0)
        RETURNING *
      `, [player.id, other.id, separate.id])

      const input = { playerId: player.id }
      const last = { ...rows[0], remaining_turns: 1 }
      const expired = { ...rows[0], remaining_turns: 0 }
      assert.deepEqual(await effects.decrement(tx, input), [last])
      assert.deepEqual(await effects.removeExpired(tx, input), [])
      assert.deepEqual(await effects.list(tx, { playerIds: [player.id] }), [last])
      assert.deepEqual(await effects.decrement(tx, input), [expired])
      assert.deepEqual(await effects.decrement(tx, input), [])
      assert.deepEqual(await effects.removeExpired(tx, input), [expired])
      assert.deepEqual(await effects.list(tx, { playerIds: [player.id] }), [])
      assert.deepEqual(await effects.list(tx, { playerIds: [other.id] }), [rows[1]])
      assert.deepEqual(await effects.list(tx, { playerIds: [separate.id] }), [rows[2]])
      await tx.query('ROLLBACK TO SAVEPOINT original_effects')
    })
  })
})
