import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { BadRequestError } from '../error.ts'

export const withMethod = defineMiddleware({
  key: 'method',
  run: (method: string) => async req => {
    if (req.method !== method) throw new BadRequestError('Unexpected HTTP method')
    return { method }
  },
})
