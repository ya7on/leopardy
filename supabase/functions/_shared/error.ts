import { type MinimalErrorPayload, PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.1/cors'

export const middlewareErrors = { detailed: false }

export class NotFoundError extends Error {}

const errors = {
  BAD_REQUEST: { status: 400, message: 'Bad request' },
  UNAUTHORIZED: { status: 401, message: 'Authentication required' },
  NOT_FOUND: { status: 404, message: 'Not found' },
  INTERNAL_ERROR: { status: 500, message: 'Internal server error' },
  SERVICE_UNAVAILABLE: { status: 503, message: 'Service temporarily unavailable' },
}

export function errorResponse(code: keyof typeof errors): Response {
  const { status, message } = errors[code]
  const body: MinimalErrorPayload = { code, message }
  return Response.json(body, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}

export function handleError(error: unknown): Response {
  if (error instanceof NotFoundError) return errorResponse('NOT_FOUND')

  const response = errorResponse(
    error instanceof PostgresPoolError ? 'SERVICE_UNAVAILABLE' : 'INTERNAL_ERROR',
  )
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  console.error('Request failed', {
    code: typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : 'UNKNOWN',
    status: response.status,
  })
  return response
}
