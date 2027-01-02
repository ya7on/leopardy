import assert from 'node:assert/strict'
import type { BroadcastEvent } from '../functions/_shared/events.ts'
import { closePool, type Database, getDatabase, type QueryExecutor } from '../functions/_shared/db.ts'
import type { Board } from '../functions/_shared/dto.ts'
import type { Tile } from '../functions/_shared/repo/boards.ts'

const status = Deno.env.get('SUPABASE_STATUS')
assert.ok(status, 'Run make check to supply local Supabase settings')
const { API_URL, DB_URL, PUBLISHABLE_KEY }: {
  API_URL: string
  DB_URL: string
  PUBLISHABLE_KEY: string
} = JSON.parse(status)
assert.equal(new URL(API_URL).hostname, '127.0.0.1')
assert.equal(new URL(DB_URL).hostname, '127.0.0.1')
Deno.env.set('SUPABASE_DB_URL', DB_URL)

Deno.test.afterEach(closePool)

export async function request(path: string, body: unknown, token?: string, method = 'POST') {
  const headers = new Headers({ apikey: PUBLISHABLE_KEY, 'Content-Type': 'application/json' })
  if (token) headers.set('Authorization', `Bearer ${token}`)
  const response = await fetch(API_URL + path, {
    method, redirect: 'error', headers, body: JSON.stringify(body),
  })
  const data = response.status === 204 ? null : await response.json()
  return { status: response.status, headers: response.headers, body: data }
}

type Users = { id: string; token: string; email: string; password: string; otherId: string }

export async function withUsers(run: (db: Database, users: Users) => Promise<void>) {
  const db = getDatabase()
  const email = `${crypto.randomUUID()}@example.com`
  const password = crypto.randomUUID()
  const signup = await request('/auth/v1/signup', { email, password, data: { display_name: 'Leo' } })
  assert.equal(signup.status, 200)
  const { user: { id }, access_token: token } = signup.body
  const otherId = crypto.randomUUID()
  try {
    assert.match(id, /^[a-f0-9-]{36}$/)
    assert.ok(token)
    await db.query('INSERT INTO auth.users (id, raw_user_meta_data) VALUES ($1, $2)', [otherId, { display_name: 'Max' }])
    await run(db, { id, token, email, password, otherId })
  } finally {
    await db.query('DELETE FROM auth.users WHERE id IN ($1, $2)', [id, otherId])
  }
}

export async function assertBroadcasts(db: Database, topic: string, ...messages: BroadcastEvent[]) {
  const { rows } = await db.query(`
    SELECT event, private,
      CASE WHEN payload ->> 'id' = id::TEXT THEN payload - 'id' ELSE payload END AS payload
    FROM realtime.messages
    WHERE topic = $1 AND extension = 'broadcast'
    ORDER BY event
  `, [topic])
  assert.deepEqual(rows, messages.map(message => ({ ...message, private: true })))
}

export async function assertTurnEvents(db: Database, gameId: string, ...messages: BroadcastEvent[]) {
  const { rows } = await db.query(`
    SELECT event, private, payload - 'id' AS payload
    FROM realtime.messages
    WHERE topic = $1 AND extension = 'broadcast'
    ORDER BY cmin::TEXT::INTEGER
  `, [`game:${gameId}`])
  assert.deepEqual(rows, messages.map(message => ({ ...message, private: true })))
}

export type TestTile = Exclude<Tile['kind'], 'portal'> | Tile

export async function createBoard(db: QueryExecutor, id: string, tiles: TestTile[] = ['bonus']): Promise<Board> {
  const board: Board = {
    id,
    name: 'Test board',
    tiles: tiles.map(tile => typeof tile === 'string' ? { kind: tile } : tile),
    curve: [
      { position: [-2, 0, 1], in: [0, 0, 0], out: [1.5, 0, 0] },
      { position: [3, 0, -1], in: [-1, 0, 0], out: [0, 0, 0] },
    ],
  }
  await db.query(`
    INSERT INTO public.boards (id, name, tiles, curve) VALUES ($1, $2, $3, $4)
  `, [id, board.name, JSON.stringify(board.tiles), JSON.stringify(board.curve)])
  return board
}

export async function removeGame(db: Database, gameId: string, boardId: string, userId: string) {
  await db.query('DELETE FROM realtime.messages WHERE topic IN ($1, $2)', [`game:${gameId}`, `user:${userId}`])
  await db.query(`
    DELETE FROM public.player_effects WHERE player_id IN (
      SELECT id FROM public.players WHERE game_id = $1
    )
  `, [gameId])
  await db.query(`
    DELETE FROM public.inventory WHERE player_id IN (
      SELECT id FROM public.players WHERE game_id = $1
    )
  `, [gameId])
  await db.query('DELETE FROM public.players WHERE game_id = $1', [gameId])
  await db.query('DELETE FROM public.games WHERE id = $1', [gameId])
  await db.query('DELETE FROM public.boards WHERE id = $1', [boardId])
}
