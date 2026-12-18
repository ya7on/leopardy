import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import { Errors } from 'npm:@supabase/server@1.10.0'
import {
  BadRequestError,
  ForbiddenError,
  InternalServerError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'

for (const [ErrorType, status, code, message] of [
  [BadRequestError, 400, 'BAD_REQUEST', 'Bad request'],
  [UnauthorizedError, 401, 'UNAUTHORIZED', 'Authentication required'],
  [ForbiddenError, 403, 'FORBIDDEN', 'Forbidden'],
  [NotFoundError, 404, 'NOT_FOUND', 'Not found'],
  [InternalServerError, 500, 'INTERNAL_ERROR', 'Internal server error'],
  [ServiceUnavailableError, 503, 'SERVICE_UNAVAILABLE', 'Service temporarily unavailable'],
] as const) {
  Deno.test(`${code} has a fixed response regardless of the internal message`, async () => {
    for (const detail of [undefined, 'Internal diagnostic']) {
      const handler = pipeline([withErrors()], async () => {
        throw new ErrorType(detail)
      })
      const response = await handler(new Request('http://localhost/'))
      assert.equal(response.status, status)
      assert.equal(response.headers.get('Cache-Control'), 'no-store')
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*')
      assert.deepEqual(await response.json(), { code, message })
    }
  })
}

Deno.test('unrelated errors cannot set the public response through matching fields', async () => {
  const handler = pipeline([withErrors()], async () => {
    throw Object.assign(new Error('Internal diagnostic'), {
      status: 400, code: 'BAD_REQUEST', publicMessage: 'Private details',
    })
  })
  const response = await handler(new Request('http://localhost/'))
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('middleware handles non-Error rejections', async () => {
  const handler = pipeline([withErrors()], async () => Promise.reject('failure'))
  const response = await handler(new Request('http://localhost/'))
  assert.equal(response.status, 500)
  assert.deepEqual(await response.json(), { code: 'INTERNAL_ERROR', message: 'Internal server error' })
})

Deno.test('middleware reports an unavailable Supabase pool as HTTP 503', async () => {
  const handler = pipeline([withErrors()], async () => {
    throw Errors.POSTGRES_POOL_BUSY({ max: 1, waitedMs: 20 })
  })
  const response = await handler(new Request('http://localhost/'))
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), {
    code: 'SERVICE_UNAVAILABLE',
    message: 'Service temporarily unavailable',
  })
})
