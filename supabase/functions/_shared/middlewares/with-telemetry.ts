import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { createLogger, flush } from '../telemetry.ts'

declare const EdgeRuntime: { waitUntil(task: Promise<void>): void }

export const withTelemetry = defineMiddleware({
  key: 'log',
  run: () => async function* () {
    try {
      return yield { log: createLogger(crypto.randomUUID()) }
    } finally {
      EdgeRuntime.waitUntil(flush())
    }
  },
})
