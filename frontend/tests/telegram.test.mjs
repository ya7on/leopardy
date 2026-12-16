import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const site = 'http://localhost:9000/'
const api = 'http://127.0.0.1:54321'
let browser
let script

before(async () => {
  const bundle = await build({
    entryPoints: ['src/auth.js'],
    bundle: true,
    write: false,
    define: {
      SUPABASE_URL: JSON.stringify(api),
      SUPABASE_PUBLISHABLE_KEY: JSON.stringify('sb_publishable_local_test'),
    },
  })
  script = bundle.outputFiles[0].text
  browser = await chromium.launch({ channel: 'chrome' })
})

after(async () => browser?.close())

// Exercise the bundled SDK with a fresh browser profile and no live credentials.
async function openSite(t) {
  const context = await browser.newContext()
  t.after(() => context.close())
  const page = await context.newPage()
  page.setDefaultTimeout(10000)
  const checks = []
  let allowed = true
  const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }
  await context.route('**/*', route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin + '/' === site) {
      if (url.pathname === '/auth.js') {
        return route.fulfill({ body: script, contentType: 'application/javascript' })
      }
      const file = url.pathname === '/' ? '/index.html' : url.pathname
      return route.fulfill({ path: 'public' + file })
    }
    if (url.origin !== api) return route.abort()
    if (request.method() === 'OPTIONS') return route.fulfill({ headers, status: 204 })
    if (url.pathname === '/auth/v1/authorize') {
      const redirect = new URL(url.searchParams.get('redirect_to'))
      redirect.searchParams.set('code', 'single-use-code')
      // A new navigation lets Playwright intercept the callback as well.
      return route.fulfill({
        contentType: 'text/html',
        body: `<script>location.replace(${JSON.stringify(redirect.href)})</script>`,
      })
    }
    if (url.pathname === '/auth/v1/token') {
      const { auth_code, code_verifier } = request.postDataJSON()
      if (auth_code !== 'single-use-code' || !code_verifier) return route.abort()
      return route.fulfill({ headers, json: {
        access_token: 'test.access.token', refresh_token: 'test-refresh',
        expires_in: 3600, token_type: 'bearer', user: { id: 'fixture' },
      } })
    }
    if (url.pathname === '/rest/v1/rpc/has_tournament_access') {
      checks.push(request.headers().authorization)
      return route.fulfill({ headers, json: allowed })
    }
    return route.abort()
  })
  return { page, checks, revoke: () => { allowed = false } }
}

test('returning twice with one code rechecks the saved session and current access', async t => {
  const { page, checks, revoke } = await openSite(t)
  await page.goto(site)
  await page.getByRole('button', { name: 'Войти через Telegram' }).click()
  await page.getByText('Доступ есть', { exact: true }).waitFor()
  assert.equal(page.url(), site)

  revoke()
  await page.goto(site + '?code=single-use-code')
  await page.getByText('Доступа нет', { exact: true }).waitFor()
  assert.equal(page.url(), site)
  assert.deepEqual(checks, ['Bearer test.access.token', 'Bearer test.access.token'])
})

test('a callback without a session cannot grant access, but a later sign-in works', async t => {
  const { page, checks } = await openSite(t)
  await page.goto(site + '?code=orphan')
  await page.getByText('Начни вход заново в том же браузере.').waitFor()
  await page.getByRole('button', { name: 'Войти через Telegram' }).waitFor()
  assert.equal(page.url(), site)
  assert.deepEqual(checks, [])

  const other = await page.context().newPage()
  await other.goto(site)
  await other.getByRole('button', { name: 'Войти через Telegram' }).click()
  await page.getByText('Доступ есть', { exact: true }).waitFor()
})

test('a cancelled login clears the callback and does not check access', async t => {
  const { page, checks } = await openSite(t)
  await page.goto(site + '#error=access_denied&error_description=ignored')
  await page.getByText('Вход не завершён. Попробуй ещё раз.').waitFor()
  assert.equal(page.url(), site)
  assert.deepEqual(checks, [])
})
