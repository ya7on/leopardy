import { type Attributes, diag, DiagConsoleLogger, DiagLogLevel, SeverityNumber } from 'npm:@opentelemetry/api@1.10.0'
import { OTLPLogExporter } from 'npm:@opentelemetry/exporter-logs-otlp-http@0.303.0'
import { defaultResource, resourceFromAttributes } from 'npm:@opentelemetry/resources@3.2.0'
import { BatchLogRecordProcessor, LoggerProvider } from 'npm:@opentelemetry/sdk-logs@3.2.0'

const provider = createProvider()
const logger = provider?.getLogger('leopardy')
const functionSlug = Deno.env.get('SUPABASE_FUNCTION_SLUG')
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
      resource: defaultResource().merge(resourceFromAttributes({ 'service.name': 'leopardy-supabase' })),
      processors: [new BatchLogRecordProcessor({ exporter })],
    })
  } catch {
    console.warn('Failed to initialize telemetry')
  }
}

export class Logger {
  readonly #requestId = crypto.randomUUID()

  info(message: string, attributes?: Attributes) {
    this.#emit(SeverityNumber.INFO, message, attributes)
  }

  warn(message: string, attributes?: Attributes) {
    this.#emit(SeverityNumber.WARN, message, attributes)
  }

  error(message: string, attributes?: Attributes) {
    this.#emit(SeverityNumber.ERROR, message, attributes)
  }

  #emit(severityNumber: SeverityNumber, message: string, attributes?: Attributes) {
    logger?.emit({
      body: message,
      severityNumber,
      severityText: SeverityNumber[severityNumber],
      attributes: { ...attributes, request_id: this.#requestId, endpoint: functionSlug },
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
