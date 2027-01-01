import { diag, DiagConsoleLogger, DiagLogLevel, SeverityNumber } from 'npm:@opentelemetry/api@1.10.0'
import { OTLPLogExporter } from 'npm:@opentelemetry/exporter-logs-otlp-http@0.303.0'
import { BatchLogRecordProcessor, LoggerProvider } from 'npm:@opentelemetry/sdk-logs@3.2.0'
import type { ItemKind } from './repo/items.ts'

type LogEvent = ['item_used', { item: ItemKind }]

const provider = createProvider()
const logger = provider?.getLogger('leopardy')
let flushing = Promise.resolve()

function createProvider() {
  const endpoint = Deno.env.get('OTEL_EXPORTER_OTLP_ENDPOINT')
  const authorization = Deno.env.get('GRAFANA_OTLP_AUTH')
  if (!endpoint || !authorization) return

  try {
    diag.setLogger(new DiagConsoleLogger(), DiagLogLevel.ERROR)
    const exporter = new OTLPLogExporter({
      url: `${endpoint.replace(/\/$/, '')}/v1/logs`,
      headers: { Authorization: authorization },
    })
    return new LoggerProvider({
      processors: [new BatchLogRecordProcessor({ exporter })],
    })
  } catch {
    console.warn('Failed to initialize telemetry')
  }
}

export class Logger {
  readonly #requestId = crypto.randomUUID()

  info(...args: LogEvent) {
    this.#emit(SeverityNumber.INFO, ...args)
  }

  warn(...args: LogEvent) {
    this.#emit(SeverityNumber.WARN, ...args)
  }

  error(...args: LogEvent) {
    this.#emit(SeverityNumber.ERROR, ...args)
  }

  #emit(severityNumber: SeverityNumber, ...[event, attributes]: LogEvent) {
    logger?.emit({
      body: event,
      severityNumber,
      severityText: SeverityNumber[severityNumber],
      attributes: { ...attributes, request_id: this.#requestId },
    })
  }
}

export function flush(): Promise<void> {
  if (!provider) return flushing

  flushing = flushing
    .then(() => provider.forceFlush())
    .catch(() => console.warn('Failed to flush telemetry'))
  return flushing
}
