import type { MinimalErrorPayload } from 'npm:@supabase/server@1.10.0'

export const middlewareErrors = { detailed: false }

const errors = {
  UNAUTHORIZED: { status: 401, message: 'Authentication required' },
  INTERNAL_ERROR: { status: 500, message: 'Internal server error' },
  SERVICE_UNAVAILABLE: { status: 503, message: 'Service temporarily unavailable' },
}

export function errorResponse(code: keyof typeof errors): Response {
  const { status, message } = errors[code]
  const body: MinimalErrorPayload = { code, message }
  return Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })
}
