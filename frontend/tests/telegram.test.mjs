import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { once } from 'node:events'
import { readFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { json } from 'node:stream/consumers'
import { after, before, test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

let browser
before(async () => {
  browser = await chromium.launch({ channel: 'chrome' })
})
after(async () => browser?.close())

async function listen(t, server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => server[Symbol.asyncDispose]())
  return `http://127.0.0.1:${server.address().port}`
}

// Chrome applies the proxy to every redirect hop, including HTTPS tunnels.
async function localContext(t, origins) {
  const blocked = []
  const proxy = createServer((request, response) => {
    blocked.push(request.headers.host)
    response.writeHead(403).end('Blocked by the test proxy')
  })
  proxy.on('connect', (request, socket) => {
    blocked.push(request.url)
    socket.end('HTTP/1.1 403 Forbidden\r\n\r\n')
  })
  const server = await listen(t, proxy)
  const bypass = origins.map(origin => {
    const url = new URL(origin)
    assert.equal(url.hostname, '127.0.0.1')
    return url.origin
  }).join(',')
  const context = await browser.newContext({ proxy: { server, bypass } })
  context.setDefaultTimeout(10000)
  t.after(() => context.close())
  return { context, blocked }
}

// Serve both ends of the redirect so Chrome follows the 302 across origins.
async function openSite(t) {
  const checks = []
  const codes = new Map()
  let allowed = true
  const api = await listen(t, createServer(async (request, response) => {
    const url = new URL(request.url, api)
    response.setHeader('Access-Control-Allow-Origin', '*')
    response.setHeader('Access-Control-Allow-Headers', '*')
    if (request.method === 'OPTIONS') return response.writeHead(204).end()

    if (url.pathname === '/auth/v1/authorize') {
      if (url.searchParams.get('redirect_to') !== site) return response.writeHead(400).end()
      const code = randomUUID()
      codes.set(code, url.searchParams.get('code_challenge'))
      const redirect = new URL(site)
      redirect.searchParams.set('code', code)
      return response.writeHead(302, { location: redirect.href }).end()
    }

    response.setHeader('Content-Type', 'application/json')
    if (url.pathname === '/auth/v1/token') {
      const { auth_code, code_verifier } = await json(request)
      const challenge = code_verifier && createHash('sha256')
        .update(code_verifier).digest('base64url')
      if (!challenge || codes.get(auth_code) !== challenge) {
        return response.writeHead(400).end(JSON.stringify({ error: 'invalid_grant' }))
      }
      codes.delete(auth_code)
      return response.end(JSON.stringify({
        access_token: 'test.access.token', refresh_token: 'test-refresh',
        expires_in: 3600, token_type: 'bearer', user: { id: 'fixture' },
      }))
    }
    if (url.pathname === '/rest/v1/rpc/has_tournament_access') {
      checks.push(request.headers.authorization)
      return response.end(JSON.stringify(allowed))
    }
    response.writeHead(404).end()
  }))

  const site = await serveSite(t, api)
  const { context, blocked } = await localContext(t, [site, api])
  t.after(() => assert.deepEqual(blocked, [], 'Unexpected network requests'))
  const page = await context.newPage()
  return { page, site, api, checks, revoke: () => { allowed = false } }
}

async function serveSite(t, api) {
  const bundle = await build({
    entryPoints: ['src/auth.js'],
    bundle: true,
    write: false,
    define: {
      SUPABASE_URL: JSON.stringify(api),
      SUPABASE_PUBLISHABLE_KEY: JSON.stringify('sb_publishable_local_test'),
    },
  })
  const assets = new Map([
    ['/', ['text/html; charset=utf-8', readFileSync('public/index.html')]],
    ['/style.css', ['text/css', readFileSync('public/style.css')]],
    ['/leopard.svg', ['image/svg+xml', readFileSync('public/leopard.svg')]],
    ['/auth.js', ['application/javascript', bundle.outputFiles[0].text]],
  ])
  const origin = await listen(t, createServer((request, response) => {
    const asset = assets.get(new URL(request.url, origin).pathname)
    if (!asset) return response.writeHead(404).end()
    const [type, body] = asset
    response.writeHead(200, { 'Content-Type': type }).end(body)
  }))
  return origin + '/'
}

async function expectResponse(page, url, status) {
  const response = await page.waitForResponse(url)
  assert.equal(response.status(), status, url)
  return response
}

async function signIn(page, site, api) {
  await page.goto(site)
  const [authorize, callback, token] = await Promise.all([
    expectResponse(page, api + '/auth/v1/authorize?*', 302),
    expectResponse(page, site + '?code=*', 200),
    expectResponse(page, api + '/auth/v1/token?grant_type=pkce', 200),
    expectResponse(page, api + '/rest/v1/rpc/has_tournament_access', 200),
    page.getByRole('button', { name: 'Войти через Telegram' }).click(),
  ])
  const params = new URL(authorize.url()).searchParams
  assert.equal(params.get('provider'), 'custom:telegram')
  assert.equal(params.get('redirect_to'), site)
  assert.equal(params.get('code_challenge_method'), 's256')
  assert.equal(callback.url(), authorize.headers().location)
  const code = new URL(callback.url()).searchParams.get('code')
  assert.equal(token.request().postDataJSON().auth_code, code)
  await page.getByText('Доступ есть', { exact: true }).waitFor()
  assert.equal(page.url(), site)
  return { callback, token }
}

test('HTTP and HTTPS redirects cannot reach a server outside the test allowlist', async t => {
  let reached = false
  const targetServer = createServer()
  targetServer.on('connection', socket => {
    reached = true
    socket.destroy()
  })
  const target = new URL(await listen(t, targetServer))
  const site = await listen(t, createServer((request, response) => {
    response.writeHead(302, { location: target.href }).end()
  }))
  const { context, blocked } = await localContext(t, [site])
  const page = await context.newPage()
  const response = await page.goto(site)
  assert.equal(response.status(), 403)
  assert.ok(blocked.includes(target.host))

  target.protocol = 'https:'
  blocked.length = 0
  await assert.rejects(page.goto(site), /ERR_TUNNEL_CONNECTION_FAILED/)
  assert.ok(blocked.includes(target.host))
  assert.equal(reached, false)
})

test('returning twice with one code rechecks the saved session and current access', async t => {
  const { page, site, api, checks, revoke } = await openSite(t)
  const { callback, token } = await signIn(page, site, api)
  assert.deepEqual(checks, ['Bearer test.access.token'])

  // The SDK removes the verifier after exchange, so replay the original POST directly.
  const replay = await fetch(api + '/auth/v1/token?grant_type=pkce', {
    method: 'POST', redirect: 'error', body: token.request().postData(),
    headers: { 'Content-Type': 'application/json' },
  })
  assert.equal(replay.status, 400)
  assert.deepEqual(await replay.json(), { error: 'invalid_grant' })

  revoke()
  await page.goto(callback.url())
  await page.getByText('Доступа нет', { exact: true }).waitFor()
  assert.equal(page.url(), site)
  assert.deepEqual(checks, ['Bearer test.access.token', 'Bearer test.access.token'])
})

test('a callback without a session cannot grant access', async t => {
  const { page, site, checks } = await openSite(t)
  await page.goto(site + '?code=orphan')
  await page.getByText('Начни вход заново в том же браузере.').waitFor()
  await page.getByRole('button', { name: 'Войти через Telegram' }).waitFor()
  assert.equal(page.url(), site)
  assert.deepEqual(checks, [])
})

test('a tab with a failed callback receives the session from another tab', async t => {
  const { page, site, api, checks } = await openSite(t)
  await page.goto(site + '?code=orphan')
  await page.getByText('Начни вход заново в том же браузере.').waitFor()
  assert.deepEqual(checks, [])

  const other = await page.context().newPage()
  await signIn(other, site, api)
  await page.getByText('Доступ есть', { exact: true }).waitFor()
  assert.deepEqual(checks, ['Bearer test.access.token', 'Bearer test.access.token'])
})

test('a cancelled login clears the callback and does not check access', async t => {
  const { page, site, checks } = await openSite(t)
  await page.goto(site + '#error=access_denied&error_description=ignored')
  await page.getByText('Вход не завершён. Попробуй ещё раз.').waitFor()
  assert.equal(page.url(), site)
  assert.deepEqual(checks, [])
})
