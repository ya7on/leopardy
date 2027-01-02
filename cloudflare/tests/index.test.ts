import { exports } from 'cloudflare:workers'
import { expect, it } from 'vitest'

it('returns 404 outside the PartyServer routes', async () => {
  const response = await exports.default.fetch('http://localhost/unknown')
  expect(response.status).toBe(404)
})

it('rejects a WebSocket connection to an unknown room type', async () => {
  const response = await exports.default.fetch('http://localhost/parties/unknown/123', {
    headers: { Upgrade: 'websocket' },
  })
  expect(response.status).toBe(400)
  expect(response.webSocket).toBeNull()
})
