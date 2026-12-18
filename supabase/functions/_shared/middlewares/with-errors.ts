import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { errorResponse, handleError } from '../error.ts'

export const withErrors = defineMiddleware({
  key: 'errorResponse',
  run: () => async function* () {
    try {
      return yield { errorResponse }
    } catch (error) {
      return handleError(error)
    }
  },
})
