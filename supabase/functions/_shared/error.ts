import { type MinimalErrorPayload, PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.1/cors'
import { DatabaseError } from 'npm:pg@8.23.1'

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

export class InternalServerError extends AppError {
  readonly status = 500
  readonly code = 'INTERNAL_ERROR'
  readonly publicMessage = 'Internal server error'
}

export class ServiceUnavailableError extends AppError {
  readonly status = 503
  readonly code = 'SERVICE_UNAVAILABLE'
  readonly publicMessage = 'Service temporarily unavailable'
}

function asAppError(error: unknown): AppError {
  if (error instanceof AppError) return error
  if (error instanceof PostgresPoolError) return new ServiceUnavailableError('Database pool unavailable')
  if (error instanceof DatabaseError) return new InternalServerError('Database query failed')
  if (error instanceof TypeError) return new InternalServerError('Unexpected TypeError')
  if (error instanceof ReferenceError) return new InternalServerError('Unexpected ReferenceError')
  return new InternalServerError('Unexpected error')
}

// Raw stacks can repeat sensitive error messages. Keep only application source locations.
function stackLocations(error: unknown) {
  if (!(error instanceof Error) || typeof error.stack !== 'string') return []
  const frames = error.stack.matchAll(/^ +at .+\/functions\/([a-zA-Z0-9_/-]+\.ts:\d+:\d+)\)?$/gm)
  return Array.from(frames, frame => frame[1])
}

function databaseCode(error: unknown) {
  if (error instanceof PostgresPoolError) return error.code
  if (error instanceof Error && error instanceof DatabaseError && 'code' in error) {
    if (typeof error.code === 'string' && /^[A-Z0-9]{5}$/.test(error.code)) return error.code
  }
}

export function handleError(error: unknown): Response {
  const { status, code, message, publicMessage } = asAppError(error)
  if (status >= 500) {
    console.error('Request failed', {
      status, code, message: message || publicMessage,
      sourceCode: databaseCode(error),
      stack: stackLocations(error),
    })
  } else if (message) {
    console.warn(code, message)
  }

  const body: MinimalErrorPayload = { code, message: publicMessage }
  return Response.json(body, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}
