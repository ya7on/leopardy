import { type MinimalErrorPayload, PostgresPoolError } from 'npm:@supabase/server@1.10.0'
import { corsHeaders } from 'npm:@supabase/supabase-js@2.120.1/cors'

export const middlewareErrors = { detailed: false }

const errors = {
  UNAUTHORIZED: { status: 401, message: 'Authentication required' },
  INTERNAL_ERROR: { status: 500, message: 'Internal server error' },
  SERVICE_UNAVAILABLE: { status: 503, message: 'Service temporarily unavailable' },
}

export function errorResponse(code: keyof typeof errors): Response {
  const { status, message } = errors[code]
  const body: MinimalErrorPayload = { code, message }
  return Response.json(body, { status, headers: { ...corsHeaders, 'Cache-Control': 'no-store' } })
}

function apiErrorCode(error: unknown): keyof typeof errors {
  if (error instanceof PostgresPoolError) return 'SERVICE_UNAVAILABLE'
  return 'INTERNAL_ERROR'
}

function diagnosticCode(error: unknown): string {
  if (!(error instanceof Error) || !('code' in error)) return 'UNKNOWN'
  const { code } = error
  return typeof code === 'string' && /^[A-Z0-9_]{1,64}$/.test(code) ? code : 'UNKNOWN'
}

export function handleError(error: unknown): Response {
  const response = errorResponse(apiErrorCode(error))
  console.error('Request failed', { code: diagnosticCode(error), status: response.status })
  return response
}
