import assert from 'node:assert/strict'
import * as games from '../functions/_shared/repo/games.ts'
import * as players from '../functions/_shared/repo/players.ts'
import { assertBroadcasts, createBoard, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/create-game'

Deno.test('create-game requires a session and an existing board and rejects invalid names', async () => {
  const boardId = crypto.randomUUID()
  const input = { boardId, name: 'Test game' }
  assert.equal((await request(path, input)).status, 401)

  await withUsers(async (db, { id, token }) => {
    assert.equal((await request(path, input, token, 'PUT')).status, 400)
    for (const body of [
      undefined, { name: 'Test game' }, { boardId, name: 42 },
      { boardId, name: '' }, { boardId, name: '   ' }, { boardId, name: 'a\0b' },
      { boardId, name: 'Я'.repeat(65) }, { boardId, name: 'Игра!' }, { boardId, name: 'Leo_1' },
      { boardId, name: 'Игра🐈' }, { boardId, name: 'Léo' }, { boardId, name: 'Літо' }, { boardId, name: 'Leo٣' },
      { boardId, name: 'A\tB' }, { boardId, name: 'A\nB' }, { boardId, name: 'A\u00a0B' },
    ]) {
      const invalid = await request(path, body, token)
      assert.equal(invalid.status, 400)
      assert.equal(invalid.body.code, 'BAD_REQUEST')
    }

    const missing = await request(path, input, token)
    assert.equal(missing.status, 404)
    assert.equal(missing.body.code, 'NOT_FOUND')
    assert.deepEqual((await db.query('SELECT id FROM public.games WHERE created_by = $1', [id])).rows, [])
  })
})

Deno.test('create-game lets a caller without a role create a game as the only player', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      const names = [undefined, null, 'Я', 'Leo Ёжик ёлка 09', 'Я'.repeat(64)]
      const results = await Promise.all(names.map(name => request(path, name === undefined ? { boardId } : {
        boardId, name: name === null ? null : `  ${name}  `, joinCode: 'ignored',
        createdBy: otherId, userId: otherId, startedAt: 'now', state: { type: 'finished', winnerId: otherId },
      }, token)))
      const gameIds = new Set<string>()
      const joinCodes = new Set<string>()
      for (const [index, result] of results.entries()) {
        assert.equal(result.status, 200)
        const { id: gameId, joinCode } = result.body.game
        assert.match(joinCode, /^[A-HJ-NP-Z2-9]{6}$/)
        gameIds.add(gameId)
        joinCodes.add(joinCode)
        assert.deepEqual(result.body, {
          game: {
            id: gameId, boardId, createdBy: id, joinCode, name: names[index] ?? null,
            state: { type: 'lobby' }, turnNumber: 0, startedAt: null, finishedAt: null,
          },
        })
        await assertBroadcasts(db, `game:${gameId}`)
        const list = await request('/functions/v1/list-players', { gameId }, token)
        assert.equal(list.status, 200)
        assert.deepEqual(list.body.players, [{ id: list.body.players[0].id, userId: id, position: 0, coins: 0 }])
      }
      assert.equal(gameIds.size, names.length)
      assert.equal(joinCodes.size, names.length)
      await assertBroadcasts(db, `user:${id}`)
      await assertBroadcasts(db, `user:${otherId}`)
      const list = await request('/functions/v1/list-games', {}, token)
      assert.equal(list.status, 200)
      assert.deepEqual(new Set(list.body.games), new Set(results.map(result => result.body.game)))
    } finally {
      await db.query('DELETE FROM public.players WHERE user_id IN ($1, $2)', [id, otherId])
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})

Deno.test('a join code conflict allows another insert in the same transaction', async () => {
  await withUsers(async (db, { id }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      const input = { boardId, createdBy: id, name: null, joinCode: 'ABCD23', state: { type: 'lobby' } } as const
      await db.transaction(async tx => {
        assert.ok(await games.tryCreate(tx, input))
        assert.equal(await games.tryCreate(tx, input), null)
        assert.ok(await games.tryCreate(tx, { ...input, joinCode: 'ABCD24' }))
      })
      const { rows } = await db.query(`
        SELECT join_code FROM public.games WHERE board_id = $1 ORDER BY join_code
      `, [boardId])
      assert.deepEqual(rows, [{ join_code: 'ABCD23' }, { join_code: 'ABCD24' }])
    } finally {
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})

Deno.test('a failed player insert rolls back the new game', async () => {
  await withUsers(async (db, { id }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await assert.rejects(db.transaction(async tx => {
        const game = await games.tryCreate(tx, {
          boardId, createdBy: id, joinCode: 'ABC234', name: null, state: { type: 'lobby' },
        })
        assert.ok(game)
        await players.create(tx, { gameId: game.id, userId: crypto.randomUUID() })
      }), { code: '23503' })
      assert.deepEqual((await db.query('SELECT id FROM public.games WHERE board_id = $1', [boardId])).rows, [])
    } finally {
      await db.query('DELETE FROM public.games WHERE board_id = $1', [boardId])
      await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
    }
  })
})
