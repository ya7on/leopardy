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

  const { log, flush } = createTelemetry(exporter)
  const events = Array.from({ length: 100 }, (_, i) => `event_${i}`)
  async function send(event: string) {
    log(event)
    await flush()
    assert.ok(exporter.getFinishedLogRecords().some(record => record.body === event))
  }

  const first = send(events[0])
  await started.promise
  const rest = events.slice(1).map(send)
  release.resolve()
  await Promise.all([first, ...rest])

  const received = exporter.getFinishedLogRecords().map(record => record.body)
  assert.deepEqual(received.toSorted(), events.toSorted())
})
