import assert from 'node:assert/strict'
import { InMemoryLogRecordExporter } from 'npm:@opentelemetry/sdk-logs@3.2.0'
import { createTelemetry } from '../functions/_shared/telemetry.ts'

Deno.test('concurrent flushes wait for delivery and send each event once', async () => {
  const exporter = new InMemoryLogRecordExporter()
  const started = Promise.withResolvers<void>()
  const release = Promise.withResolvers<void>()
  const deliver = exporter.export.bind(exporter)
  exporter.export = (records, done) => {
    started.resolve()
    release.promise.then(() => deliver(records, done))
  }

  const { createLogger, flush } = createTelemetry(exporter)
  const requestIds = Array.from({ length: 100 }, () => crypto.randomUUID())
  async function send(requestId: string) {
    const log = createLogger(requestId)
    log('item_used', { item: 'magnet' })
    await flush()
    assert.ok(exporter.getFinishedLogRecords().some(record => record.attributes.request_id === requestId))
  }

  const first = send(requestIds[0])
  await started.promise
  const rest = requestIds.slice(1).map(send)
  release.resolve()
  await Promise.all([first, ...rest])

  const received = exporter.getFinishedLogRecords().map(record => record.attributes.request_id)
  assert.deepEqual(received.toSorted(), requestIds.toSorted())
})
