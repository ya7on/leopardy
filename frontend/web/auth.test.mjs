import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { runInNewContext } from 'node:vm'

const source = readFileSync(new URL('../build/web/auth.js', import.meta.url), 'utf8')
const session = { user: { email: 'player@example.test' }, access_token: 'private' }

function browser(methods, path = '/') {
  const window = new EventTarget()
  const location = new URL(path, 'http://127.0.0.1:5173')
  const history = { replaceState: (_, __, url) => { location.href = new URL(url, location) } }
  const events = []
  const auth = {
    getSession: async () => ({ data: { session: null } }),
    onAuthStateChange(listener) {
      this.listener = listener
      return { data: { subscription: { unsubscribe: () => { this.listener = null } } } }
    },
    ...methods,
  }
  const supabase = {
    createClient(_url, _key, options) {
      assert.equal(options.auth.flowType, 'pkce')
      assert.equal(options.auth.detectSessionInUrl, false)
      return { auth, functions: { invoke: methods.invoke } }
    },
  }
  const authConfig = { url: 'http://127.0.0.1:54321', key: 'sb_publishable_test' }
  runInNewContext(source, { window, location, history, URLSearchParams, authConfig, supabase })
  const bridge = window.leopardyAuth
  const start = () => bridge.startAuth((...args) => events.push(args))
  return { bridge, events, auth, start, location }
}

test('Telegram returns to the root and exchanges the code only once', async () => {
  let exchanges = 0
  let redirect
  const { start, bridge, location, events } = browser({
    async signInWithOAuth(request) {
      redirect = request
      return {}
    },
    async exchangeCodeForSession(code, options) {
      exchanges++
      assert.equal(code, 'one-use')
      assert.equal(options.flowId, 'flow')
      return {}
    },
    getSession: async () => ({ data: { session } }),
  }, '/?code=one-use&sb_flow_id=flow')
  await start()
  assert.equal(location.href, location.origin + '/')
  assert.deepEqual(events[0], ['signed_in', ''])
  await start()
  assert.equal(exchanges, 1)
  await bridge.telegram()
  assert.equal(redirect.provider, 'custom:telegram')
  assert.equal(redirect.options.redirectTo, location.origin + '/')
})

test('a rejected Telegram login clears the error from the URL and allows retry', async () => {
  const { start, location, events } = browser({}, '/#error=access_denied')
  await start()
  assert.equal(location.hash, '')
  assert.deepEqual(events, [['signed_out', 'incomplete']])
  await start()
  assert.deepEqual(events.at(-1), ['signed_out', ''])
})

test('a failed session check can be retried without repeating a PKCE exchange', async () => {
  let exchanges = 0
  const { start, bridge, auth, events } = browser({
    async exchangeCodeForSession() {
      exchanges++
      return { error: { code: 'pkce_code_verifier_not_found' } }
    },
    getSession: async () => ({ error: new Error('offline') }),
  }, '/?code=expired')
  await start()
  assert.deepEqual(events.at(-1), ['restore_failed', ''])
  auth.getSession = async () => ({ data: { session } })
  await bridge.restore()
  assert.deepEqual(events.at(-1), ['signed_in', ''])
  assert.equal(exchanges, 1)
})

test('password errors, sign-in and local sign-out send only UI data to Godot', async () => {
  const { start, bridge, events } = browser({
    signInWithPassword: async ({ password }) => password === 'pass'
      ? { data: { session } }
      : { data: {}, error: { code: 'invalid_credentials' } },
    async signOut({ scope }) {
      assert.equal(scope, 'local')
      return {}
    },
  })
  await start()
  await bridge.signIn(session.user.email, 'wrong')
  await bridge.signIn(session.user.email, 'pass')
  await bridge.signOut()
  assert.deepEqual(events, [
    ['signed_out', ''],
    ['signed_out', 'credentials'],
    ['signed_in', ''],
    ['signed_out', ''],
  ])
})

test('a late session check cannot undo sign-out in another tab', async () => {
  const { start, bridge, events, auth } = browser({})
  await start()
  auth.listener('SIGNED_IN', session)
  auth.getSession = async () => ({ data: { session } })
  const pending = bridge.restore()
  auth.listener('SIGNED_OUT', null)
  await pending
  assert.deepEqual(events.at(-1), ['signed_out', ''])
  bridge.stopAuth()
  assert.equal(auth.listener, null)
})

test('games require game.play and pass only the names in server order to Godot', async () => {
  const calls = []
  const { bridge, start } = browser({
    getSession: async () => ({ data: { session } }),
    async invoke(name) {
      calls.push(name)
      if (name === 'get-me') return { data: { permissions: ['game.play'] } }
      return { data: { games: [{ id: '1', name: 'Январь' }, { id: '2', name: null }] } }
    },
  })
  await start()
  const results = []
  await bridge.loadGames((...args) => results.push(args))
  assert.deepEqual(calls, ['get-me', 'list-games'])
  assert.deepEqual(results, [['ready', '["Январь",null]']])
})

test('a signed-in user without game.play does not request the list', async () => {
  const calls = []
  const { bridge, start } = browser({
    getSession: async () => ({ data: { session } }),
    async invoke(name) {
      calls.push(name)
      return { data: { permissions: [] } }
    },
  })
  await start()
  const results = []
  await bridge.loadGames(state => results.push(state))
  assert.deepEqual(calls, ['get-me'])
  assert.deepEqual(results, ['denied'])
})

test('retry distinguishes function errors from a successful empty list', async () => {
  const replies = [
    { error: new Error('offline') },
    { data: { permissions: ['game.play'] } },
    { error: new Error('offline') },
    { data: { permissions: ['game.play'] } },
    { data: { games: [] } },
  ]
  const { bridge, start } = browser({
    getSession: async () => ({ data: { session } }),
    invoke: async () => replies.shift(),
  })
  await start()
  const results = []
  for (let attempt = 0; attempt < 3; attempt++) {
    await bridge.loadGames((...args) => results.push(args))
  }
  assert.deepEqual(results, [['failed'], ['failed'], ['ready', '[]']])
})

test('a pending game list cannot reach Godot after sign-out in another tab', async () => {
  const { bridge, start, auth } = browser({
    getSession: async () => ({ data: { session } }),
    async invoke(name) {
      if (name === 'get-me') return { data: { permissions: ['game.play'] } }
      auth.listener('SIGNED_OUT', null)
      return { data: { games: [{ name: 'Previous session' }] } }
    },
  })
  await start()
  const results = []
  await bridge.loadGames((...args) => results.push(args))
  assert.deepEqual(results, [])
})
