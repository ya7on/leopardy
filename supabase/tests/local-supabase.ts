import assert from 'node:assert/strict'
import { closePool, connect, type Database } from '../functions/_shared/db.ts'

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
  return { status: response.status, headers: response.headers, body: await response.json() }
}

type Users = { id: string; token: string; otherId: string }

export async function withUsers(run: (db: Database, users: Users) => Promise<void>) {
  const db = await connect()
  try {
    const signup = await request('/auth/v1/signup', {
      email: `${crypto.randomUUID()}@example.com`, password: crypto.randomUUID(),
    })
    assert.equal(signup.status, 200)
    const { user: { id }, access_token: token } = signup.body
    const otherId = crypto.randomUUID()
    try {
      assert.match(id, /^[a-f0-9-]{36}$/)
      assert.ok(token)
      await db.query('INSERT INTO auth.users (id) VALUES ($1)', [otherId])
      await run(db, { id, token, otherId })
    } finally {
      await db.query('DELETE FROM auth.users WHERE id IN ($1, $2)', [id, otherId])
    }
  } finally {
    db.release()
  }
}
