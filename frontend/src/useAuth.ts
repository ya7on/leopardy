import type { Subscription, SupabaseClient } from '@supabase/supabase-js'
import { onMounted, onUnmounted, ref } from 'vue'
import { createSupabase } from './supabase'

type AuthClient = SupabaseClient['auth']
type AuthState = 'pending' | 'signedOut' | 'signedIn' | 'sessionError' | 'startupError'

async function finishSignIn(auth: AuthClient) {
  const params = new URLSearchParams(location.search)
  const code = params.get('code')
  const failed = params.has('error') || new URLSearchParams(location.hash.slice(1)).has('error')
  if (!failed && !code) return ''

  try {
    if (failed || !code) return 'Вход не завершён. Попробуй ещё раз.'
    const { error } = await auth.exchangeCodeForSession(code)
    if (!error) return ''
    if (error.code === 'pkce_code_verifier_not_found') {
      return 'Начни вход заново в том же браузере.'
    }
    return 'Не удалось получить сессию. Войди ещё раз.'
  } finally {
    history.replaceState(null, '', '/')
  }
}

export function useAuth() {
  const state = ref<AuthState>('pending')
  const message = ref('')
  let auth: AuthClient | undefined
  let subscription: Subscription | undefined
  let revision = 0

  function show(next: AuthState, text = '') {
    state.value = next
    message.value = text
  }

  async function checkSession(signedOutMessage = '') {
    if (!auth) return
    const current = ++revision
    const { data, error } = await auth.getSession()
    if (current !== revision) return
    if (error) return show('sessionError', 'Не удалось восстановить вход.')
    if (!data.session) return show('signedOut', signedOutMessage)
    show('signedIn', 'Вы вошли в систему')
  }

  async function login() {
    if (!auth) return show('signedOut', 'Для входа нужно настроить Supabase.')
    ++revision
    show('pending', 'Переходим в Telegram…')
    const { error } = await auth.signInWithOAuth({
      provider: 'custom:telegram',
      options: { redirectTo: location.origin + '/' },
    })
    if (error) show('signedOut', 'Не удалось открыть Telegram.')
  }

  async function logout() {
    if (!auth) return
    ++revision
    show('pending', 'Выходим…')
    const { error } = await auth.signOut({ scope: 'local' })
    if (error) return show('signedIn', 'Не удалось выйти. Попробуй ещё раз.')
    show('signedOut')
  }

  function retry() {
    show('pending', 'Проверяем сессию…')
    return checkSession()
  }

  function onPageShow(event: PageTransitionEvent) {
    if (event.persisted) checkSession()
  }

  onMounted(async () => {
    try {
      auth = createSupabase()?.auth
      if (!auth) return show('signedOut')
      const callbackMessage = await finishSignIn(auth)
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
      await checkSession(callbackMessage)
    } catch {
      show('startupError', 'Не удалось запустить вход. Обнови страницу.')
    }
  })

  onUnmounted(() => {
    ++revision
    auth = undefined
    subscription?.unsubscribe()
    window.removeEventListener('pageshow', onPageShow)
  })

  return { state, message, login, retry, logout }
}
