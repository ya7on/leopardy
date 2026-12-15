import { createClient } from '@supabase/supabase-js'

const provider = 'custom:telegram'
const status = document.querySelector('#status')
const login = document.querySelector('#login')
const logout = document.querySelector('#logout')
const retry = document.querySelector('#retry')

function show(message, ...visible) {
  status.textContent = message
  status.hidden = !message
  for (const element of [login, logout, retry]) {
    element.hidden = !visible.includes(element)
  }
}

async function start() {
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: false },
  })
  const { auth } = client
  let revision = 0

  async function checkAccess() {
    const current = ++revision
    const { data, error } = await auth.getSession()
    if (current !== revision) return
    if (error) return show('Не удалось восстановить вход.', retry, logout)
    if (!data.session) return show('', login)

    const result = await client.rpc('has_tournament_access')
    if (current !== revision) return
    if (result.error) return show('Не удалось проверить доступ. Попробуй ещё раз.', retry, logout)
    show(result.data === true ? 'Доступ есть' : 'Доступа нет', logout)
  }

  login.onclick = async () => {
    ++revision
    show('Переходим в Telegram…')
    const { error } = await auth.signInWithOAuth({
      provider,
      options: { redirectTo: location.origin + '/' },
    })
    if (error) show('Не удалось открыть Telegram.', login)
  }

  logout.onclick = async () => {
    ++revision
    show('Выходим…')
    const { error } = await auth.signOut({ scope: 'local' })
    if (error) return show('Не удалось выйти. Попробуй ещё раз.', logout)
    show('', login)
  }

  retry.onclick = () => {
    show('Проверяем доступ…')
    checkAccess()
  }

  const params = new URLSearchParams(location.search)
  const code = params.get('code')
  const failed = params.has('error') || new URLSearchParams(location.hash.slice(1)).has('error')
  if (failed || code) {
    const error = failed || (await auth.exchangeCodeForSession(code)).error
    history.replaceState(null, '', '/')
    if (error) {
      return show('Вход не завершён. Попробуй ещё раз.', login)
    }
  }

  auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT') {
      ++revision
      show('', login)
    } else if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED') {
      // Run outside the Auth client's session lock.
      setTimeout(checkAccess, 0)
    }
  })
  window.addEventListener('pageshow', event => {
    if (event.persisted) checkAccess()
  })
  await checkAccess()
}

if (SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
  start().catch(() => show('Не удалось запустить вход. Обнови страницу.'))
} else {
  show('')
}
