/// <reference types="npm:@supabase/functions-js@2.120.1/src/edge-runtime.d.ts" />

import { defineMiddleware } from 'npm:@supabase/middleware@1.0.0'
import { flush, Logger } from '../telemetry.ts'

export const withTelemetry = defineMiddleware({
  key: 'log',
  run: () => async function* (req) {
    const log = new Logger()
    const start = performance.now()
    let status = 500
    try {
      const response = yield { log }
      status = response.status
      return response
    } finally {
      log.info('http_request', {
        method: req.method,
        status,
        duration_ms: Math.round(performance.now() - start),
      })
      EdgeRuntime.waitUntil(flush())
    }
  },
})
