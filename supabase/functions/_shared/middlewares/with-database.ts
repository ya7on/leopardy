import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { database } from '../db.ts'

export const withDatabase = defineMiddleware({
  key: 'db',
  run: () => async () => ({ db: database }),
})
