import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { errorResponse } from '../error.ts'

export const withMethod = defineMiddleware({
  key: 'method',
  run: (method: string) => async req => {
    if (req.method !== method) return errorResponse('BAD_REQUEST')
    return { method }
  },
})
