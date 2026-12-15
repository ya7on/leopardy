import { renderStandings } from './standings.js'
import { createClient } from '@supabase/supabase-js'

const provider = 'custom:telegram'
const status = document.querySelector('#status')
const login = document.querySelector('#login')
const logout = document.querySelector('#logout')
const retry = document.querySelector('#retry')
const standings = document.querySelector('#standings')

function show(message, ...visible) {
  status.textContent = message
  status.hidden = !message
  if (!visible.includes(standings)) standings.tBodies[0].replaceChildren()
  for (const element of [login, logout, retry, standings]) {
    element.hidden = !visible.includes(element)
  }
}

async function finishSignIn(auth) {
  const params = new URLSearchParams(location.search)
  const code = params.get('code')
  const failed = params.has('error') || new URLSearchParams(location.hash.slice(1)).has('error')
  if (!failed && !code) return ''

  try {
    if (failed) return 'Вход не завершён. Попробуй ещё раз.'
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

async function start() {
  const client = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: { flowType: 'pkce', detectSessionInUrl: false },
  })
  const { auth } = client
  let revision = 0

  async function checkAccess(signedOutMessage = '') {
    const current = ++revision
    const { data, error } = await auth.getSession()
    if (current !== revision) return
    if (error) return show('Не удалось восстановить вход.', retry, logout)
    if (!data.session) return show(signedOutMessage, login)

    const result = await client.rpc('has_tournament_access')
    if (current !== revision) return
    if (result.error) return show('Не удалось проверить доступ. Попробуй ещё раз.', retry, logout)
    if (result.data !== true) return show('Доступа нет', logout)

    const balances = await client.rpc('get_standings')
    if (current !== revision) return
    if (balances.error) return show('Не удалось загрузить топ игроков.', retry, logout)
    if (!balances.data.length) return show('В топе пока нет игроков.', logout)
    renderStandings(standings, balances.data)
    show('', standings, logout)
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

  const callbackMessage = await finishSignIn(auth)

  // Another tab may have completed sign-in while this callback was in flight.
  // Keep listening even if this tab could not exchange the single-use code.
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
  await checkAccess(callbackMessage)
}

if (SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY) {
  start().catch(() => show('Не удалось запустить вход. Обнови страницу.'))
} else {
  show('')
}
