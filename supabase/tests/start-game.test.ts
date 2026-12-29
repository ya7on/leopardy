import assert from 'node:assert/strict'
import { toGame, toPlayer } from '../functions/_shared/dto.ts'
import * as games from '../functions/_shared/repo/games.ts'
import * as players from '../functions/_shared/repo/players.ts'
import * as realtime from '../functions/_shared/repo/realtime.ts'
import { assertBroadcasts, createBoard, removeGame, request, withUsers } from './local-supabase.ts'

const path = '/functions/v1/start-game'

Deno.test('start-game requires a session and hides games from callers without membership', async () => {
  const gameId = crypto.randomUUID()
  assert.equal((await request(path, { gameId })).status, 401)
  await withUsers(async (db, { id, token, otherId }) => {
    assert.equal((await request(path, { gameId }, token, 'PUT')).status, 400)
    for (const body of [undefined, {}, { gameId: 'bad' }, { gameId: [gameId] }]) {
      const invalid = await request(path, body, token)
      assert.equal(invalid.status, 400)
      assert.equal(invalid.body.code, 'BAD_REQUEST')
    }
    const start = () => request(path, { gameId, userId: otherId, createdBy: id }, token)
    const missing = await start()
    assert.equal(missing.status, 404)
    assert.equal(missing.body.code, 'NOT_FOUND')

    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    try {
      await db.query(`
        INSERT INTO public.games (id, board_id, created_by, join_code, state)
        VALUES ($1, $2, $3, 'STA222', '{"type":"lobby"}')
      `, [gameId, boardId, id])
      await players.create(db, { gameId, userId: otherId })
      const hidden = await start()
      assert.equal(hidden.status, 404, 'The creator must be a player')
      assert.deepEqual(hidden.body, missing.body)
      assert.equal((await games.get(db, { gameId })).started_at, null)
      await assertBroadcasts(db, `game:${gameId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('only the creator can start a multiplayer game, even if another player is an admin', async () => {
  await withUsers(async (db, creator) => {
    await withUsers(async (_, guest) => {
      const boardId = crypto.randomUUID()
      await createBoard(db, boardId)
      const created = await request('/functions/v1/create-game', { boardId }, creator.token)
      const gameId = created.body.game.id
      try {
        const startAsGuest = () => request(path, { gameId, userId: creator.id, createdBy: guest.id }, guest.token)
        assert.equal((await startAsGuest()).status, 404)
        await players.create(db, { gameId, userId: guest.id })
        assert.equal((await startAsGuest()).status, 403)
        await db.query("INSERT INTO private.user_roles (user_id, role) VALUES ($1, 'admin')", [guest.id])
        const denied = await startAsGuest()
        assert.equal(denied.status, 403)
        assert.equal(denied.body.code, 'FORBIDDEN')
        assert.deepEqual((await request('/functions/v1/get-game', { gameId }, guest.token)).body, created.body)
        await assertBroadcasts(db, `game:${gameId}`)

        const started = await request(path, { gameId }, creator.token)
        assert.equal(started.status, 200)
        assert.ok(started.body.game.startedAt)
        assert.deepEqual((await request('/functions/v1/get-game', { gameId }, guest.token)).body, started.body)
        await assertBroadcasts(db, `game:${gameId}`, { event: 'game.updated', payload: started.body })
      } finally {
        await removeGame(db, gameId, boardId, creator.id)
      }
    })
  })
})

Deno.test('concurrent solo starts give one game.updated and cannot restart an active or finished game', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    const created = await request('/functions/v1/create-game', { boardId, name: 'Solo' }, token)
    const gameId = created.body.game.id
    try {
      const start = () => request(path, { gameId }, token)
      const results = await Promise.all([start(), start()])
      assert.deepEqual(results.map(r => r.status).sort(), [200, 403])
      const started = results.find(r => r.status === 200)!.body
      const active = await games.get(db, { gameId })
      assert.ok(active.started_at)
      assert.deepEqual(active.updated_at, active.started_at)
      assert.deepEqual(started, { game: { ...created.body.game, startedAt: active.started_at.toISOString() } })
      assert.equal((await start()).status, 403)
      assert.deepEqual(await games.get(db, { gameId }), active)

      await db.query(`
        UPDATE public.games SET finished_at = NOW(), turn_number = 3, updated_at = NOW() WHERE id = $1
      `, [gameId])
      const finished = await games.get(db, { gameId })
      assert.equal((await start()).status, 403)
      assert.deepEqual(await games.get(db, { gameId }), finished)
      await assertBroadcasts(db, `game:${gameId}`, { event: 'game.updated', payload: started })
      await assertBroadcasts(db, `user:${id}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})

Deno.test('a concurrent join either enters the lobby before the start or gets 403', async () => {
  await withUsers(async (db, creator) => {
    await withUsers(async (_, guest) => {
      const boardId = crypto.randomUUID()
      await createBoard(db, boardId)
      const created = await request('/functions/v1/create-game', { boardId }, creator.token)
      const { id: gameId, joinCode } = created.body.game
      try {
        const [start, join] = await Promise.all([
          request(path, { gameId }, creator.token),
          request('/functions/v1/join-game', { kind: 'code', code: joinCode }, guest.token),
        ])
        assert.equal(start.status, 200)
        assert.ok(start.body.game.startedAt)
        const update = { event: 'game.updated', payload: start.body } as const
        if (join.status === 200) {
          assert.deepEqual(join.body, created.body)
          const player = await players.getByUserId(db, { gameId, userId: guest.id })
          await assertBroadcasts(db, `game:${gameId}`, update, {
            event: 'player.created', payload: { player: toPlayer(player) },
          })
        } else {
          assert.equal(join.status, 403)
          assert.equal(await players.isParticipant(db, { gameId, userId: guest.id }), false)
          await assertBroadcasts(db, `game:${gameId}`, update)
        }
      } finally {
        await removeGame(db, gameId, boardId, creator.id)
      }
    })
  })
})

Deno.test('a rollback cancels the start time and the game.updated event', async () => {
  await withUsers(async (db, { id, token }) => {
    const boardId = crypto.randomUUID()
    await createBoard(db, boardId)
    const created = await request('/functions/v1/create-game', { boardId }, token)
    const gameId = created.body.game.id
    try {
      const rollback = new Error('Roll back the start')
      await assert.rejects(db.transaction(async tx => {
        const game = await games.getForUpdate(tx, { gameId })
        const updated = await games.update(tx, { ...game, started: true, finished: false })
        await realtime.sendGame(tx, { gameId, event: 'game.updated', payload: { game: toGame(updated) } })
        throw rollback
      }), error => error === rollback)
      assert.deepEqual((await request('/functions/v1/get-game', { gameId }, token)).body, created.body)
      await assertBroadcasts(db, `game:${gameId}`)
    } finally {
      await removeGame(db, gameId, boardId, id)
    }
  })
})
