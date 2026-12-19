# Runtime

The Godot Web export offers Telegram and email/password sign-in for existing
accounts. Signing in or restoring a session opens the game list. The
sign-out button in the upper right returns to the title screen. The native
editor preview shows the title screen with a browser-only notice.

The HTML head loads the public configuration, Supabase JS and the compiled
bridge before starting Godot. The auth panel keeps its JavaScript callback
alive while mounted and disconnects it on exit. Supabase JS owns the session.
The auth callback sends only the UI state and error code to Godot.

Supabase Auth events update other tabs. On a return from browser history,
the bridge rechecks the session. The user can retry a failed session check.

## Game list

The bridge calls `get-me` and checks for `game.play` before calling
[`list-games`](../../docs/games.md#list-games). It discards responses from
previous sessions. Godot displays the names in server order in a scrollable,
read-only list. Unnamed games use a placeholder. Missing permission and an
empty list have separate messages. A retry after a request failure checks
permissions again.

## Local preview

Use Node.js 24 and Godot 4.8 with the matching Web export templates.
Put `godot` on your PATH and follow the [local account setup](../../docs/telegram-access.md#local-sign-in).
Set `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `frontend/.env.local`
using the local API URL and publishable key from `npx supabase@3.6.0 status`.
Run these commands in `frontend/` and rebuild when the configuration changes.

```sh
npm --prefix web ci
bash export-web.sh
node --test web/auth.test.mjs
python3 -m http.server 5173 --bind 127.0.0.1 --directory build/web
```

Open [the local preview](http://127.0.0.1:5173/) in a WebGL 2 browser.
Use email and password locally. Tests mock the Telegram provider.

## Deployment

The Vercel project root is `frontend/`. Configure the two public Supabase
values in the build environment. Never use a secret or service role key.
The build downloads and checks
the Godot release archives, extracts the editor and single-threaded Web
template, then runs the same export script as CI. Vercel serves only
`build/web/`. Old login and game links redirect to the title screen.
