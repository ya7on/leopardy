import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { handleError } from '../error.ts'

export const withErrors = defineMiddleware({
  key: 'errorBoundary',
  run: () => async function* () {
    try {
      return yield { errorBoundary: true }
    } catch (error) {
      return handleError(error)
    }
  },
})
