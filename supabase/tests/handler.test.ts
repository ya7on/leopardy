import assert from 'node:assert/strict'
import { Errors } from 'npm:@supabase/server@1.10.0'
import { withErrorHandling } from '../functions/_shared/handler.ts'

const request = new Request('http://localhost/')

Deno.test('preserves an existing middleware response', async () => {
  const unauthorized = new Response(null, { status: 401 })
  const fetch = withErrorHandling(async () => unauthorized)
  assert.equal(await fetch(request), unauthorized)
})

Deno.test('hides unexpected errors outside the database query', async () => {
  const fetch = withErrorHandling(() => Promise.reject(new Error('private details')))
  const response = await fetch(request)
  assert.equal(response.status, 500)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
  assert.equal(response.headers.get('Cache-Control'), 'no-store')
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('reports an unavailable Postgres pool as a temporary failure', async () => {
  const fetch = withErrorHandling(async () => {
    throw Errors.POSTGRES_POOL_BUSY({ max: 1, waitedMs: 20 })
  })
  const response = await fetch(request)
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    code: 'SERVICE_UNAVAILABLE',
    message: 'Service temporarily unavailable',
  })
})
