import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { ZodError } from 'npm:zod@4.6.7'
import { BadRequestError, handleError } from '../error.ts'

export const withErrors = defineMiddleware({
  key: 'errorBoundary',
  run: () => async function* () {
    try {
      return yield { errorBoundary: true }
    } catch (error) {
      if (error instanceof ZodError) return handleError(new BadRequestError('Invalid request'))
      return handleError(error)
    }
  },
})
