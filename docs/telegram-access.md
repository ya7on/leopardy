# Telegram access

The site signs in with Supabase Auth using PKCE. A successful sign-in creates a
session even for someone outside the whitelist. The site checks
`public.has_tournament_access()` before loading the standings.

The browser exchanges each Telegram callback code once. If another tab has
already finished the exchange, the page checks the stored session and asks the
database for access again. Without a session it keeps the sign-in button
available and listens for sign-in events from other tabs.

## Configure the project

1. Apply the [migrations](../supabase/migrations/)
   using your Supabase migration workflow. A Vercel deployment only builds the site.
2. Configure [Telegram Login](https://core.telegram.org/bots/telegram-login)
   as a [custom OIDC provider](https://supabase.com/docs/guides/auth/custom-oauth-providers)
   with identifier `custom:telegram`, issuer `https://oauth.telegram.org`,
   scopes `openid, profile` and **Allow users without email** enabled.
   Register the exact Supabase callback URL in BotFather. Allow first-time
   sign-ins in Supabase. Set the Site URL and allowed redirects to the site root.
3. **Include `id` in the provider's `custom_claims_allowlist`.**
   Telegram's numeric peer ID is separate from the OIDC subject (`sub`).
   The profile scope requests this field, but Supabase only preserves
   [explicitly selected custom claims](https://github.com/supabase/auth/blob/master/openapi.yaml).
   If the setting is missing in the dashboard, use the Admin API below.
4. In Vercel, set the project root to `frontend` and provide `SUPABASE_URL`
   and `SUPABASE_PUBLISHABLE_KEY` (`sb_publishable_…`) before building.
   Both values are public. Keep the bot token, OAuth secret and Supabase
   secret keys out of the frontend. Rebuild after changing either variable.
5. In Supabase Dashboard → Table Editor, select the `private` schema, open
   `telegram_whitelist`, and insert the numeric user peer ID in `telegram_id`.
   The table starts empty. Set `role` to `admin` for non-playing organizers.
   Deleting a row revokes access **and removes that player's balance and position**.
   Refresh the page to see changes.

## Roles and coin balances

New and existing whitelist entries default to `player`. Both roles can read
`public.get_standings()`. It checks access again on the server and returns
only `player` and `coins`, highest balance first. Admins never appear.
Players without a balance show up with zero coins. The name comes from their
Telegram identity. Until a name is available, the site uses a temporary
number based on the current roster. Telegram peer IDs stay private.

Use the Dashboard Table Editor to insert or update a row in
`private.player_balances`. Enter the whitelisted `telegram_id` and the new
integer balance in `coins`. Leave the generated `role` column alone.
The [coin migration](../supabase/migrations/20261216000100_player_coins.sql)
preserves existing totals one for one, including negative balances.
There is no transaction history. Deleting a row resets the displayed balance
to zero. Before making a player an admin, remove their balance row.
The foreign key prevents a balance from belonging to an admin.
Neither role can edit balances or roles through the website.

## Board positions

The [position migration](../supabase/migrations/20261216000200_player_positions.sql)
starts every existing player on cell `0`. New players also start there.
In the Dashboard Table Editor, update `cell` in `private.player_positions`
for the player's `telegram_id`. Each player has one current cell. Cell
numbers are nonnegative integers, and multiple players can share a cell.

Changing a player to an admin removes their position. Switching back to
player starts them at `0`. Re-saving the same role preserves their cell.
Positions stay private and have no effect on coin balances or leaderboard
rank. The website does not move players or display a board yet.

## Configure custom claims with the Admin API

Run this once from a trusted local zsh shell after installing dependencies in
`frontend`. Use your project's Supabase secret key only for this admin operation.
The prompt hides the key. The command preserves existing claim names.

```sh
cd frontend
npm ci
(
  read 'project?Supabase project ref: '
  read -rs 'key?Supabase secret key: '
  echo
  PROJECT_REF="$project" SUPABASE_SECRET_KEY="$key" node --input-type=module <<'JS'
import { createClient } from '@supabase/supabase-js'
const ref = process.env.PROJECT_REF
if (!/^[a-z0-9]+$/.test(ref)) throw Error('Invalid project ref')
const { auth } = createClient('https://' + ref + '.supabase.co', process.env.SUPABASE_SECRET_KEY)
const providers = auth.admin.customProviders
const id = 'custom:telegram'
const current = await providers.getProvider(id)
if (current.error) throw current.error
if (current.data.issuer !== 'https://oauth.telegram.org') throw Error('Unexpected issuer')
const claims = new Set(current.data.custom_claims_allowlist)
claims.add('id')
const result = await providers.updateProvider(id, { custom_claims_allowlist: [...claims] })
if (result.error) throw result.error
if (!result.data.custom_claims_allowlist?.includes('id')) throw Error('Claim was not saved')
console.log('Telegram ID capture enabled')
JS
)
```

Sign out and sign in again after changing the provider. Reloading the page
only rechecks access. A fresh Telegram login updates the stored identity.
To distinguish a missing claim from an unlisted ID, run this query in the
Dashboard SQL Editor immediately after sign-in. It checks the most recent
Telegram login across the project without printing any IDs.

```sql
select i.identity_data #>> '{custom_claims,id}' is not null as has_peer_id,
       exists (
         select 1 from private.telegram_whitelist w
         where w.telegram_id::text = i.identity_data #>> '{custom_claims,id}'
       ) as matches_list
from auth.identities i
where i.provider = 'custom:telegram'
order by i.last_sign_in_at desc nulls last
limit 1;
```

## Access boundary and local checks

Only the server reads the list. The RPC joins the caller's Auth-managed
Telegram identity to the whitelist. It takes no arguments and returns a
boolean. Missing claims deny access. Editable user metadata has no role in
authorization. Keep the private schema outside the Data API. Future protected
tables and functions must enforce the same check in their RLS policies or
server-side code.

Run `make check` from the repository root for local database and browser tests.
The browser tests use an installed Google Chrome and mocked Supabase responses.
To run them separately, use `npm ci` and `npm test` in `frontend`. For the
site, run `npm ci` and `npm run build` in `frontend` and serve `dist/`.
Use only local Supabase settings for tests.
