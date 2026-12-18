import assert from 'node:assert/strict'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../functions/_shared/error.ts'
import { withErrors } from '../functions/_shared/middlewares/with-errors.ts'

for (const [ErrorType, status, code, message] of [
  [BadRequestError, 400, 'BAD_REQUEST', 'Bad request'],
  [UnauthorizedError, 401, 'UNAUTHORIZED', 'Authentication required'],
  [ForbiddenError, 403, 'FORBIDDEN', 'Forbidden'],
  [NotFoundError, 404, 'NOT_FOUND', 'Not found'],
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
