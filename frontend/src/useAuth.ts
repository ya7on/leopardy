import type { Subscription, SupabaseClient } from '@supabase/supabase-js'
import { onMounted, onUnmounted, ref } from 'vue'
import { type Router, useRouter } from 'vue-router'
import { getSupabase } from './supabase'

type AuthClient = SupabaseClient['auth']
type AuthState = 'idle' | 'signedOut' | 'signedIn' | 'redirecting' | 'signingIn' | 'signingOut' | 'checking'
type AuthError =
  | 'incomplete'
  | 'missingVerifier'
  | 'exchange'
  | 'sessionRestore'
  | 'notConfigured'
  | 'login'
  | 'invalidCredentials'
  | 'passwordLogin'
  | 'logout'
  | 'startup'

async function finishSignIn(auth: AuthClient, router: Router): Promise<AuthError | undefined> {
  const params = new URLSearchParams(location.search)
  const code = params.get('code')
  const failed = params.has('error') || new URLSearchParams(location.hash.slice(1)).has('error')
  if (!failed && !code) return

  try {
    if (failed || !code) return 'incomplete'
    const { error } = await auth.exchangeCodeForSession(code)
    if (!error) return
    if (error.code === 'pkce_code_verifier_not_found') {
      return 'missingVerifier'
    }
    return 'exchange'
  } finally {
    await router.replace({ name: 'login' })
  }
}

export function useAuth() {
  const router = useRouter()
  const state = ref<AuthState>('idle')
  const userId = ref<string>()
  const errorCode = ref<AuthError>()
  let auth: AuthClient | undefined
  let subscription: Subscription | undefined
  let revision = 0

  function show(next: AuthState, error?: AuthError) {
    if (next === 'signedOut' || next === 'idle') userId.value = undefined
    state.value = next
    errorCode.value = error
  }

  async function checkSession(callbackError?: AuthError) {
    if (!auth) return
    const current = ++revision
    const { data, error } = await auth.getSession()
    if (current !== revision) return
    if (error) return show('idle', 'sessionRestore')
    if (!data.session) return show('signedOut', callbackError)
    userId.value = data.session.user.id
    show('signedIn')
  }

  async function loginWithTelegram() {
    if (!auth) return show('signedOut', 'notConfigured')
    ++revision
    show('redirecting')
    const { error } = await auth.signInWithOAuth({
      provider: 'custom:telegram',
      options: { redirectTo: location.origin + '/' },
    })
    if (error) show('signedOut', 'login')
  }

  async function loginWithPassword(email: string, password: string) {
    if (!auth) return show('signedOut', 'notConfigured')
    const current = ++revision
    show('signingIn')
    const { data, error } = await auth.signInWithPassword({ email, password })
    if (current !== revision) return
    if (error) {
      return show('signedOut', error.code === 'invalid_credentials' ? 'invalidCredentials' : 'passwordLogin')
    }
    userId.value = data.user.id
    show('signedIn')
  }

  async function logout() {
    if (!auth) return
    ++revision
    show('signingOut')
    const { error } = await auth.signOut({ scope: 'local' })
    if (error) return show('signedIn', 'logout')
    show('signedOut')
  }

  function retry() {
    show('checking')
    return checkSession()
  }

  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) checkSession()
  }

  onMounted(async () => {
    try {
      auth = getSupabase()?.auth
      if (!auth) return show('signedOut')
      const callbackError = await finishSignIn(auth, router)
      if (!auth) return

      // Another tab may have exchanged the single-use code. Listen even after a failed callback.
      subscription = auth.onAuthStateChange(event => {
        if (event === 'SIGNED_OUT') {
          ++revision
          show('signedOut')
        } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
          // Run outside the Auth client's session lock.
          setTimeout(checkSession, 0)
        }
      }).data.subscription
      window.addEventListener('pageshow', onPageShow)
      await checkSession(callbackError)
    } catch {
      show('idle', 'startup')
    }
  })

  onUnmounted(() => {
    ++revision
    auth = undefined
    subscription?.unsubscribe()
    window.removeEventListener('pageshow', onPageShow)
  })

  return { state, userId, errorCode, loginWithTelegram, loginWithPassword, retry, logout }
}
