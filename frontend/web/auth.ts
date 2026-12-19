declare const supabase: typeof import('@supabase/supabase-js')
declare const authConfig: { url: string; key: string }

type Auth = import('@supabase/supabase-js').SupabaseClient['auth']
type AuthState = 'signed_in' | 'signed_out' | 'restore_failed' | 'unavailable'
type AuthCallback = (state: AuthState, email: string, error: string) => void

async function finishTelegram(client: Auth) {
  const query = new URLSearchParams(location.search)
  const code = query.get('code')
  const failed = query.has('error') || new URLSearchParams(location.hash.slice(1)).has('error')
  if (!code && !failed) return ''

  const flowId = query.get('sb_flow_id')
  history.replaceState(history.state, '', location.pathname)
  if (failed || !code) return 'incomplete'
  const { error } = await client.exchangeCodeForSession(code, flowId ? { flowId } : undefined)
  if (!error) return ''
  return error.code === 'pkce_code_verifier_not_found' ? 'missing_verifier' : 'exchange'
}

function createAuthBridge() {
  const { url, key } = authConfig
  const auth = url && key ? supabase.createClient(url, key, {
    auth: { flowType: 'pkce', detectSessionInUrl: false },
  }).auth : null

  let notify: AuthCallback | undefined
  let subscription: import('@supabase/supabase-js').Subscription | undefined
  // Ignore pending requests after a newer auth event or a scene change.
  let revision = 0

  async function restore(problem = '') {
    if (!auth) return notify?.('unavailable', '', '')
    const current = ++revision
    try {
      const { data, error } = await auth.getSession()
      if (current !== revision) return
      if (error) return notify?.('restore_failed', '', '')
      if (data.session) notify?.('signed_in', data.session.user.email ?? '', '')
      else notify?.('signed_out', '', problem)
    } catch {
      if (current === revision) notify?.('restore_failed', '', '')
    }
  }

  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) void restore()
  }

  function stopAuth() {
    ++revision
    notify = undefined
    subscription?.unsubscribe()
    window.removeEventListener('pageshow', onPageShow)
  }

  async function startAuth(callback: AuthCallback) {
    stopAuth()
    notify = callback
    if (!auth) return callback('unavailable', '', '')

    const current = revision
    const problem = await finishTelegram(auth).catch(() => 'exchange')
    if (current !== revision) return

    subscription = auth.onAuthStateChange((event, session) => {
      if (event === 'SIGNED_OUT') {
        ++revision
        notify?.('signed_out', '', '')
      } else if ((event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') && session) {
        ++revision
        notify?.('signed_in', session.user.email ?? '', '')
      }
    }).data.subscription
    window.addEventListener('pageshow', onPageShow)
    await restore(problem)
  }

  async function signIn(email: string, password: string) {
    if (!auth) return
    const current = ++revision
    try {
      const { data, error } = await auth.signInWithPassword({ email, password })
      if (current !== revision) return
      if (data.session) return notify?.('signed_in', data.session.user.email ?? '', '')
      notify?.('signed_out', '', error?.code === 'invalid_credentials' ? 'credentials' : 'password')
    } catch {
      if (current === revision) notify?.('signed_out', '', 'password')
    }
  }

  async function telegram() {
    if (!auth) return
    const current = ++revision
    try {
      const { error } = await auth.signInWithOAuth({
        provider: 'custom:telegram',
        options: { redirectTo: location.origin + '/' },
      })
      if (error) throw error
    } catch {
      if (current === revision) notify?.('signed_out', '', 'telegram')
    }
  }

  async function signOut() {
    if (!auth) return
    const current = ++revision
    try {
      const { error } = await auth.signOut({ scope: 'local' })
      if (error) throw error
      if (current === revision) notify?.('signed_out', '', '')
    } catch {
      if (current === revision) notify?.('signed_in', '', 'logout')
    }
  }

  return { startAuth, stopAuth, signIn, telegram, signOut, restore }
}

Object.assign(window, { leopardyAuth: createAuthBridge() })
