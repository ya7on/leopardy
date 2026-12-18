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

export function handleError(error: unknown): Response {
  let appError: AppError
  if (error instanceof AppError) {
    appError = error
  } else if (error instanceof PostgresPoolError) {
    appError = new ServiceUnavailableError()
  } else {
    appError = new InternalServerError()
  }

  if (appError.status >= 500) console.error(error)
  else console.warn(error)

  const body: MinimalErrorPayload = { code: appError.code, message: appError.publicMessage }
  return Response.json(body, {
    status: appError.status,
    headers: { ...corsHeaders, 'Cache-Control': 'no-store' },
  })
}
