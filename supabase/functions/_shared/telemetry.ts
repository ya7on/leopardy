import { diag, DiagConsoleLogger, DiagLogLevel } from 'npm:@opentelemetry/api@1.10.0'
import { OTLPLogExporter } from 'npm:@opentelemetry/exporter-logs-otlp-http@0.303.0'
import { BatchLogRecordProcessor, LoggerProvider, type LogRecordExporter } from 'npm:@opentelemetry/sdk-logs@3.2.0'
import type { ItemKind } from './repo/items.ts'

type LogEvent = ['item_used', { item: ItemKind }]

function createExporter() {
  const endpoint = Deno.env.get('OTEL_EXPORTER_OTLP_ENDPOINT')
  const authorization = Deno.env.get('GRAFANA_OTLP_AUTH')
  if (!endpoint || !authorization) return

  try {
    diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ERROR)
    return new OTLPLogExporter({
      url: `${endpoint.replace(/\/$/, '')}/v1/logs`,
      headers: { Authorization: authorization },
    })
  } catch {
    console.warn('Failed to initialize telemetry')
  }
}

export function createTelemetry(exporter?: LogRecordExporter) {
  const provider = exporter && new LoggerProvider({
    processors: [new BatchLogRecordProcessor({ exporter })],
  })
  const logger = provider?.getLogger('leopardy')
  let flushing = Promise.resolve()

  function createLogger(requestId: string) {
    return (...[event, attributes]: LogEvent) => {
      logger?.emit({ body: event, attributes: { ...attributes, request_id: requestId } })
    }
  }

  function flush(): Promise<void> {
    if (!provider) return flushing

    flushing = flushing
      .then(() => provider.forceFlush())
      .catch(() => console.warn('Failed to flush telemetry'))
    return flushing
  }

  return { createLogger, flush }
}

export const { createLogger, flush } = createTelemetry(createExporter())
