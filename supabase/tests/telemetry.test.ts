import assert from 'node:assert/strict'
import { OTLPLogExporter } from 'npm:@opentelemetry/exporter-logs-otlp-http@0.303.0'
import { InMemoryLogRecordExporter } from 'npm:@opentelemetry/sdk-logs@3.2.0'

Deno.test('concurrent flushes wait for delivery and send each event once', async () => {
  const exporter = new InMemoryLogRecordExporter()
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const originalExport = OTLPLogExporter.prototype.export
  OTLPLogExporter.prototype.export = (records, done) => {
    started.resolve()
    release.promise.then(() => exporter.export(records, done))
  }

  const endpoint = Deno.env.get('OTEL_EXPORTER_OTLP_ENDPOINT')
  const authorization = Deno.env.get('GRAFANA_OTLP_AUTH')
  try {
    Deno.env.set('OTEL_EXPORTER_OTLP_ENDPOINT', 'http://127.0.0.1:4318')
    Deno.env.set('GRAFANA_OTLP_AUTH', 'Basic test')
    const { Logger, flush } = await import('../functions/_shared/telemetry.ts')
    function send() {
      new Logger().info('item_used', { item: 'magnet' })
      return flush()
    }

    const first = send()
    await started.promise
    const rest = Array.from({ length: 99 }, send)
    release.resolve()
    await Promise.all([first, ...rest])
    const received = exporter.getFinishedLogRecords().map(record => record.attributes.request_id)
    assert.equal(received.length, 100)
    assert.equal(new Set(received).size, 100)
  } finally {
    OTLPLogExporter.prototype.export = originalExport
    if (endpoint === undefined) Deno.env.delete('OTEL_EXPORTER_OTLP_ENDPOINT')
    else Deno.env.set('OTEL_EXPORTER_OTLP_ENDPOINT', endpoint)
    if (authorization === undefined) Deno.env.delete('GRAFANA_OTLP_AUTH')
    else Deno.env.set('GRAFANA_OTLP_AUTH', authorization)
  }
})
