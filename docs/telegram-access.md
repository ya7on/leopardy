# Telegram access

The site signs in with Supabase Auth using PKCE. A successful sign-in creates a
session even for someone outside the whitelist. The WIP screen then asks
`public.has_tournament_access()` for the current user's access status.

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
   The table starts empty. Delete a row to revoke access. Refresh the page
   to see the result of the next check.

## Game permissions

The whitelist controls site access. Playing also requires the `player` role.
The [RBAC migration](../supabase/migrations/20261216000000_tournament_rbac.sql)
maps `player` to `game.play` in `private.role_permissions`. Signing in and
adding a Telegram ID to the whitelist leave the account without a role.

### Enable the access token hook

After applying the migration, open **Authentication → Hooks** in the hosted
Supabase Dashboard. Enable the **Custom Access Token** hook using the Postgres
function `public.custom_access_token_hook`. The local stack uses the hook
configured in [config.toml](../supabase/config.toml). The hosted project
requires this setup separately.

The hook adapts the [Supabase RBAC guide](https://supabase.com/docs/guides/api/custom-claims-and-role-based-access-control-rbac)
to multiple roles. It sets `user_roles` in the access token to an array of
all assigned roles, such as `["player"]`, or `[]` for an unassigned account.
It preserves the built-in `role` claim. Supabase Auth can read assignments
but cannot change them. Keep the `private` schema outside the Data API.

### Assign or revoke a role

1. After the user's first sign-in, copy their UUID from **Authentication → Users**.
2. In **Table Editor → private → user_roles**, insert a row with that UUID
   in `user_id` and `player` in `role`. Each distinct role gets its own row
   for the same UUID. Currently only `player` is defined.
3. Delete the matching row to revoke just that role. Assignment changes take
   effect when Auth issues a new access token. Sign out and back in to test
   immediately. A token can retain old roles until it expires. Removing the
   Telegram ID from the whitelist blocks the next authorization check even
   with an existing token.

### Check permission

Use `(select public.authorize('game.play'))` in game RLS policies or check
the same function inside protected RPCs. It requires both a matching Telegram
whitelist entry and a permission granted by any role in `user_roles`.
An empty or missing array grants nothing. Changing a role's permissions
affects the next check, even with the same token. The current WIP screen
checks site access only.

The signed-in Supabase client can also check the current user's permission.

```js
const { data, error } = await client.rpc('authorize', {
  requested_permission: 'game.play',
})
if (error) throw error
console.log(data)
```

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
