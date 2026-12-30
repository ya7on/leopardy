import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { flush } from '../telemetry.ts'

declare const EdgeRuntime: { waitUntil(task: Promise<void>): void }

export const withTelemetry = defineMiddleware({
  key: 'telemetry',
  run: () => async function* () {
    try {
      return yield { telemetry: true }
    } finally {
      EdgeRuntime.waitUntil(flush())
    }
  },
})
