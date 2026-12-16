import type { FetchHandler } from 'npm:@supabase/middleware@1.0.0'
import { handleError } from './errors.ts'

export function withErrorHandling(handler: FetchHandler): FetchHandler {
  return async (request, context) => {
    try {
      return await handler(request, context)
    } catch (error) {
      return handleError(error)
    }
  }
}
