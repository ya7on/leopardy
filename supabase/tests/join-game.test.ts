import assert from 'node:assert/strict'
import { toPlayer } from '../functions/_shared/dto.ts'
import * as players from '../functions/_shared/repo/players.ts'
import * as realtime from '../functions/_shared/repo/realtime.ts'
import { assertBroadcasts, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/join-game'
const input = { kind: 'code', code: 'ABC234' }

Deno.test('join-game requires a session, a supported kind and a valid code', async () => {
  assert.equal((await request(path, input)).status, 401)
  await withUsers(async (_, { token, otherId }) => {
    assert.equal((await request(path, input, token, 'PUT')).status, 400)
    for (const body of [
      undefined, {}, { code: input.code }, { kind: 'code' }, { ...input, kind: 'unknown' },
      { ...input, userId: otherId }, { ...input, code: 234567 }, { ...input, code: null },
      { ...input, code: 'ABC23' }, { ...input, code: 'ABC2345' }, { ...input, code: 'AB 234' },
      { ...input, code: 'IO0123' }, { ...input, code: 'АBC234' }, { ...input, code: 'ß2345' },
    ]) {
      const invalid = await request(path, body, token)
      assert.equal(invalid.status, 400)
      assert.equal(invalid.body.code, 'BAD_REQUEST')
    }
    const missing = await request(path, input, token)
    assert.equal(missing.status, 404)
    assert.equal(missing.body.code, 'NOT_FOUND')
  })
})

Deno.test('concurrent join-game requests add the caller once and send one private player.created event', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, $4, '{"type":"lobby"}')
      `, [gameId, boardId, otherId, input.code])
      const creator = await players.create(db, { gameId, userId: otherId })
      const get = () => request('/functions/v1/get-game', { gameId }, token)
      assert.equal((await get()).status, 404)

      const results = await Promise.all([
        request(path, input, token),
        request(path, { kind: 'code', code: '  aBc234  ' }, token),
      ])
      const game = {
        id: gameId, boardId, createdBy: otherId, joinCode: input.code, name: null,
        state: { type: 'lobby' }, turnNumber: 0, startedAt: null, finishedAt: null,
      }
      for (const result of results) {
        assert.equal(result.status, 200)
        assert.deepEqual(result.body, { game })
      }
      assert.deepEqual((await get()).body, { game })
      assert.deepEqual((await request('/functions/v1/list-games', {}, token)).body, { games: [game] })
      const list = await request('/functions/v1/list-players', { gameId }, token)
      const player = { id: list.body.players[1].id, userId: id, position: 0, coins: 0 }
      assert.deepEqual(list.body, { players: [toPlayer(creator), player] })
      await assertBroadcasts(db, `game:${gameId}`, { event: 'player.created', payload: { player } })
      await assertBroadcasts(db, `user:${id}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('join-game accepts the creator before the start and rejects all requests after the start', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    const created = await request('/functions/v1/create-game', { boardId }, token)
    const { id: gameId, joinCode } = created.body.game
    try {
      const join = () => request(path, { kind: 'code', code: joinCode }, token)
      const again = await join()
      assert.equal(again.status, 200)
      assert.deepEqual(again.body, created.body)
      await db.query('UPDATE public.games SET started_at = NOW(), updated_at = NOW() WHERE id = $1', [gameId])
      const active = await join()
      assert.equal(active.status, 403)
      assert.equal(active.body.code, 'FORBIDDEN')
      await db.query('UPDATE public.games SET finished_at = NOW(), updated_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await join()).status, 403)
      assert.equal((await players.list(db, { gameIds: [gameId] })).length, 1)
      await assertBroadcasts(db, `game:${gameId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('a rollback cancels both the new player and player.created, and a late caller cannot join', async () => {
  await withUsers(async (db, { id, token, otherId }) => {
    const boardId = crypto.randomUUID()
    const gameId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, $4, '{"type":"lobby"}')
      `, [gameId, boardId, otherId, input.code])
      await players.create(db, { gameId, userId: otherId })
      const rollback = new Error('Roll back the new player')
      await assert.rejects(db.transaction(async tx => {
        const player = await players.create(tx, { gameId, userId: id })
        await realtime.sendGame(tx, { gameId, event: 'player.created', payload: { player: toPlayer(player) } })
        throw rollback
      }), error => error === rollback)
      await db.query('UPDATE public.games SET started_at = NOW(), updated_at = NOW() WHERE id = $1', [gameId])
      assert.equal((await request(path, input, token)).status, 403)
      assert.equal(await players.isParticipant(db, { gameId, userId: id }), false)
      await assertBroadcasts(db, `game:${gameId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})
