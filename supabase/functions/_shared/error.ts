import { type MinimalErrorPayload, PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.1/cors'

export const middlewareErrors = { detailed: false }

export abstract class AppError extends Error {
  abstract readonly status: number
  abstract readonly code: string
  abstract readonly publicMessage: string
}

export class BadRequestError extends AppError {
  readonly status = 400
  readonly code = 'BAD_REQUEST'
  readonly publicMessage = 'Bad request'
}

export class UnauthorizedError extends AppError {
  readonly status = 401
  readonly code = 'UNAUTHORIZED'
  readonly publicMessage = 'Authentication required'
}

export class ForbiddenError extends AppError {
  readonly status = 403
  readonly code = 'FORBIDDEN'
  readonly publicMessage = 'Forbidden'
}

export class NotFoundError extends AppError {
  readonly status = 404
  readonly code = 'NOT_FOUND'
  readonly publicMessage = 'Not found'
}

function errorResponse(status: number, code: string, message: string): Response {
  const body: MinimalErrorPayload = { code, message }
  return Response.json(body, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}

export function handleError(error: unknown): Response {
  if (error instanceof AppError) {
    if (error.message) console.warn(error.code, error.message)
    return errorResponse(error.status, error.code, error.publicMessage)
  }

  const response = error instanceof PostgresPoolError
    ? errorResponse(503, 'SERVICE_UNAVAILABLE', 'Service temporarily unavailable')
    : errorResponse(500, 'INTERNAL_ERROR', 'Internal server error')
  const code = error instanceof Error && 'code' in error ? error.code : undefined
  console.error('Request failed', {
    code: typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : 'UNKNOWN',
    status: response.status,
  })
  return response
}
