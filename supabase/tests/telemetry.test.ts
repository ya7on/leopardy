import assert from 'node:assert/strict'
import { OTLPLogExporter } from 'npm:@opentelemetry/exporter-logs-otlp-http@0.303.0'
import { InMemoryLogRecordExporter } from 'npm:@opentelemetry/sdk-logs@3.2.0'
import { pipeline } from 'npm:@supabase/middleware@1.0.0'

Deno.test('telemetry skips OPTIONS and exports one access log per concurrent POST', async () => {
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
  const tasks: Promise<void>[] = []
  try {
    Object.assign(globalThis, { EdgeRuntime: { waitUntil: (task: Promise<void>) => tasks.push(task) } })
    Deno.env.set('OTEL_EXPORTER_OTLP_ENDPOINT', 'http://127.0.0.1:4318')
    Deno.env.set('GRAFANA_OTLP_AUTH', 'Basic test')
    const { withTelemetry } = await import('../functions/_shared/middlewares/with-telemetry.ts')
    const handler = pipeline([withTelemetry()], async () => new Response(null, { status: 204 }))
    const send = () => handler(new Request('http://localhost/', { method: 'POST' }))

    const preflight = await handler(new Request('http://localhost/', { method: 'OPTIONS' }))
    assert.equal(preflight.status, 204)

    await send()
    await started.promise
    await Promise.all(Array.from({ length: 99 }, send))
    release.resolve()
    await Promise.all(tasks)
    const records = exporter.getFinishedLogRecords()
    assert.equal(records.length, 100)
    assert.equal(new Set(records.map(record => record.attributes.request_id)).size, 100)
    for (const { body, attributes, resource, instrumentationScope } of records) {
      assert.equal(resource.attributes['service.name'], 'leopardy-supabase')
      assert.equal(instrumentationScope.name, 'leopardy')
      assert.equal(body, 'http_request')
      assert.equal(attributes.method, 'POST')
      assert.equal(attributes.status, 204)
      assert.ok(Number(attributes.duration_ms) >= 0)
    }
  } finally {
    Reflect.deleteProperty(globalThis, 'EdgeRuntime')
    OTLPLogExporter.prototype.export = originalExport
    if (endpoint === undefined) Deno.env.delete('OTEL_EXPORTER_OTLP_ENDPOINT')
    else Deno.env.set('OTEL_EXPORTER_OTLP_ENDPOINT', endpoint)
    if (authorization === undefined) Deno.env.delete('GRAFANA_OTLP_AUTH')
    else Deno.env.set('GRAFANA_OTLP_AUTH', authorization)
  }
})
