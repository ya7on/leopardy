/// <reference types="npm:@supabase/functions-js@2.120.1/src/edge-runtime.d.ts" />

import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { flush, Logger } from '../telemetry.ts'

export const withTelemetry = defineMiddleware({
  key: 'log',
  run: () => async function* () {
    try {
      return yield { log: new Logger() }
    } finally {
      EdgeRuntime.waitUntil(flush())
    }
  },
})
